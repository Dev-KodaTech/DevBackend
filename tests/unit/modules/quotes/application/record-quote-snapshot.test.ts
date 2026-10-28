import { beforeEach, describe, expect, it } from 'vitest';

import { RecordQuoteSnapshot } from '../../../../../src/modules/quotes/application/record-quote-snapshot.js';
import { quoteUnavailable } from '../../../../../src/shared/application/app-error.js';
import { err } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { buildQuote, FakeQuoteProvider } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';
import { InMemoryQuoteSnapshotRepository } from '../../../../support/fakes/in-memory-quote-snapshot-repository.js';

const SCHEDULED_AT = new Date('2026-10-27T13:20:00.000Z');

describe('RecordQuoteSnapshot', () => {
  let clock: FakeClock;
  let provider: FakeQuoteProvider;
  let cache: InMemoryQuoteCache;
  let repository: InMemoryQuoteSnapshotRepository;

  const recordSnapshot = (scheduledAt = SCHEDULED_AT) =>
    new RecordQuoteSnapshot(provider, repository, cache).execute(scheduledAt);

  beforeEach(() => {
    clock = new FakeClock(SCHEDULED_AT);
    provider = new FakeQuoteProvider(clock);
    cache = new InMemoryQuoteCache();
    repository = new InMemoryQuoteSnapshotRepository();
    cache.history = [];
  });

  it('nova tentativa 40 s depois usa o slot do instante agendado, não o atual', async () => {
    clock.set('2026-10-27T13:29:40.000Z');
    const quotedAt = new Date('2026-10-27T13:29:38.000Z');
    provider.quote = { buyPriceCents: 43000000n, sellPriceCents: 43000100n, quotedAt };

    const result = await recordSnapshot(new Date('2026-10-27T13:20:00.050Z'));

    expect(result.isOk).toBe(true);
    expect(repository.snapshots).toHaveLength(1);
    const [snapshot] = repository.snapshots;
    expect(snapshot?.slotAt).toEqual(new Date('2026-10-27T13:20:00.000Z'));
    expect(snapshot?.buyPrice.centsPerBtc).toBe(43000000n);
    expect(snapshot?.sellPrice.centsPerBtc).toBe(43000100n);
    expect(snapshot?.quotedAt).toEqual(quotedAt);
  });

  it('atualiza a cotação atual no cache e invalida o histórico', async () => {
    await recordSnapshot();

    expect(cache.writes).toHaveLength(1);
    expect(cache.current?.fetchedAt).toEqual(SCHEDULED_AT);
    expect(cache.history).toBeNull();
    expect(cache.historyInvalidations).toBe(1);
  });

  it('fonte falha → err sem gravar nada nem mexer no cache', async () => {
    provider.shouldFail = true;
    cache.current = buildQuote({ buyPriceCents: 1n, sellPriceCents: 2n }, SCHEDULED_AT);

    const result = await recordSnapshot();

    expect(result).toEqual(err(quoteUnavailable()));
    expect(repository.snapshots).toEqual([]);
    expect(cache.writes).toEqual([]);
    expect(cache.history).toEqual([]);
    expect(cache.historyInvalidations).toBe(0);
  });

  it('falha do banco → err sem atualizar o cache', async () => {
    repository.shouldFail = true;

    const result = await recordSnapshot();

    expect(result).toMatchObject({ isOk: false, error: { kind: 'PersistenceFailure' } });
    expect(cache.writes).toEqual([]);
    expect(cache.historyInvalidations).toBe(0);
  });
});
