import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PurgeOldQuotes } from '../../../../../src/modules/quotes/application/purge-old-quotes.js';
import type { InfoLogger } from '../../../../../src/shared/application/logger.js';
import { persistenceFailure } from '../../../../../src/shared/application/app-error.js';
import { err, ok } from '../../../../../src/shared/domain/result.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { buildQuote } from '../../../../support/fakes/fake-quote-provider.js';
import { InMemoryQuoteSnapshotRepository } from '../../../../support/fakes/in-memory-quote-snapshot-repository.js';

const NOW = new Date('2026-10-27T06:15:00.000Z');
const CUTOFF = new Date('2026-07-29T06:15:00.000Z');

const snapshotAt = (slotAt: Date) => {
  const quote = buildQuote({ buyPriceCents: 100n, sellPriceCents: 101n }, slotAt);
  return { slotAt, buyPrice: quote.buyPrice, sellPrice: quote.sellPrice, quotedAt: slotAt };
};

describe('PurgeOldQuotes', () => {
  let repository: InMemoryQuoteSnapshotRepository;
  let logInfo: ReturnType<typeof vi.fn<InfoLogger['info']>>;

  const purge = () =>
    new PurgeOldQuotes(repository, new FakeClock(NOW), { info: logInfo }).execute();

  beforeEach(() => {
    repository = new InMemoryQuoteSnapshotRepository();
    logInfo = vi.fn<InfoLogger['info']>();
  });

  it('corte = now − 90 dias; remove só os anteriores e devolve a quantidade', async () => {
    repository.snapshots.push(
      snapshotAt(new Date(CUTOFF.getTime() - 600_000)),
      snapshotAt(new Date(CUTOFF.getTime() - 1)),
      snapshotAt(CUTOFF),
      snapshotAt(new Date('2026-10-27T06:10:00.000Z')),
    );

    const result = await purge();

    expect(result).toEqual(ok(2));
    expect(repository.deleteCalls).toEqual([CUTOFF]);
    expect(repository.snapshots.map((s) => s.slotAt)).toEqual([
      CUTOFF,
      new Date('2026-10-27T06:10:00.000Z'),
    ]);
    expect(logInfo).toHaveBeenCalledWith(
      { removed: 2, cutoff: CUTOFF.toISOString() },
      expect.any(String),
    );
  });

  it('nada a remover → ok(0)', async () => {
    expect(await purge()).toEqual(ok(0));
  });

  it('falha do banco → PersistenceFailure sem logar sucesso', async () => {
    repository.shouldFail = true;

    expect(await purge()).toEqual(err(persistenceFailure()));
    expect(logInfo).not.toHaveBeenCalled();
  });
});
