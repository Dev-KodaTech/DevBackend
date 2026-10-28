import { beforeEach, describe, expect, it } from 'vitest';

import { GetQuoteHistory } from '../../../../../src/modules/quotes/application/get-quote-history.js';
import type { QuoteSnapshot } from '../../../../../src/modules/quotes/application/quote-snapshot-repository.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import { err, type Result } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { buildQuote } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryQuoteCache } from '../../../../support/fakes/in-memory-quote-cache.js';
import { InMemoryQuoteSnapshotRepository } from '../../../../support/fakes/in-memory-quote-snapshot-repository.js';

const NOW = new Date('2026-10-27T13:05:00.000Z');
const DAY_AGO = new Date('2026-10-26T13:05:00.000Z');

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};

const snapshotAt = (slotAt: string, buyPriceCents = 43000000n): QuoteSnapshot => {
  const at = new Date(slotAt);
  const quote = buildQuote({ buyPriceCents, sellPriceCents: buyPriceCents + 100n }, at);
  return { slotAt: at, buyPrice: quote.buyPrice, sellPrice: quote.sellPrice, quotedAt: at };
};

describe('GetQuoteHistory', () => {
  let cache: InMemoryQuoteCache;
  let repository: InMemoryQuoteSnapshotRepository;

  const getHistory = () => new GetQuoteHistory(repository, cache, new FakeClock(NOW)).execute();

  beforeEach(() => {
    cache = new InMemoryQuoteCache();
    repository = new InMemoryQuoteSnapshotRepository();
  });

  it('cache presente → usa sem ir ao repositório', async () => {
    const cached = [snapshotAt('2026-10-27T12:50:00.000Z'), snapshotAt('2026-10-27T13:00:00.000Z')];
    cache.history = cached;

    const points = unwrap(await getHistory());

    expect(points).toEqual(cached);
    expect(repository.listCalls).toEqual([]);
  });

  it('cache ausente → lê slotAt > now − 24h em ordem ascendente, grava no cache e devolve', async () => {
    repository.snapshots.push(
      snapshotAt('2026-10-27T13:00:00.000Z'),
      snapshotAt('2026-10-26T13:00:00.000Z'),
      snapshotAt('2026-10-26T13:10:00.000Z'),
    );

    const points = unwrap(await getHistory());

    expect(repository.listCalls).toEqual([DAY_AGO]);
    expect(points.map((p) => p.slotAt.toISOString())).toEqual([
      '2026-10-26T13:10:00.000Z',
      '2026-10-27T13:00:00.000Z',
    ]);
    expect(cache.history).toEqual(points);
  });

  it('falha do cache → cai para o repositório', async () => {
    cache.failHistory = true;
    repository.snapshots.push(snapshotAt('2026-10-27T13:00:00.000Z'));

    const points = unwrap(await getHistory());

    expect(points).toHaveLength(1);
    expect(repository.listCalls).toEqual([DAY_AGO]);
  });

  it('sem snapshots → lista vazia', async () => {
    expect(unwrap(await getHistory())).toEqual([]);
  });

  it('falha do repositório → PersistenceFailure e nada é gravado no cache', async () => {
    repository.shouldFail = true;

    expect(await getHistory()).toEqual(err(persistenceFailure()));
    expect(cache.history).toBeNull();
  });
});
