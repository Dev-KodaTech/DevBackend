import { afterAll, beforeEach, describe, expect, inject, it } from 'vitest';

import type { QuoteSnapshot } from '../../../src/modules/quotes/application/quote-snapshot-repository.js';
import { PrismaQuoteSnapshotRepository } from '../../../src/modules/quotes/infrastructure/prisma-quote-snapshot-repository.js';
import { ok } from '../../../src/shared/domain/result.js';
import { createPrismaClient } from '../../../src/shared/infrastructure/prisma/prisma-client.js';
import { insertQuoteSnapshot } from '../../support/db-fixtures.js';
import { FakeClock } from '../../support/fakes/fake-clock.js';
import { buildQuote } from '../../support/fakes/fake-quote-provider.js';
import { SequentialIdGenerator } from '../../support/fakes/sequential-id-generator.js';

/** Alinhado ao slot para que `now − 90d` também seja um `slot_at` válido (CHECK do banco). */
const NOW = new Date('2026-10-27T13:00:00.000Z');
const MINUTE = 60_000;

const snapshotAt = (slotAt: Date, buyPriceCents = 43000000n): QuoteSnapshot => {
  const quote = buildQuote({ buyPriceCents, sellPriceCents: buyPriceCents + 100n }, slotAt);
  return { slotAt, buyPrice: quote.buyPrice, sellPrice: quote.sellPrice, quotedAt: slotAt };
};

describe('PrismaQuoteSnapshotRepository', () => {
  const prisma = createPrismaClient(inject('databaseUrl'));
  let repository: PrismaQuoteSnapshotRepository;

  beforeEach(() => {
    repository = new PrismaQuoteSnapshotRepository(
      prisma,
      new SequentialIdGenerator(),
      new FakeClock(NOW),
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('inserir duas vezes o mesmo slot_at mantém uma linha (ON CONFLICT DO NOTHING)', async () => {
    const slotAt = new Date('2026-10-27T13:00:00.000Z');

    expect(await repository.insertIgnoringDuplicate(snapshotAt(slotAt, 43000000n))).toEqual(ok());
    expect(await repository.insertIgnoringDuplicate(snapshotAt(slotAt, 44000000n))).toEqual(ok());

    const rows = await prisma.quoteSnapshot.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      slotAt,
      buyPriceCents: 43000000n,
      sellPriceCents: 43000100n,
      quotedAt: slotAt,
      createdAt: NOW,
    });
  });

  it('deleteOlderThan(now − 90d) remove só os anteriores ao corte', async () => {
    const cutoff = new Date(NOW.getTime() - 90 * 24 * 60 * MINUTE);
    for (const slotAt of [
      new Date(cutoff.getTime() - 10 * MINUTE),
      new Date(cutoff.getTime() - 20 * MINUTE),
      cutoff,
      new Date('2026-10-27T13:00:00.000Z'),
    ]) {
      await insertQuoteSnapshot(prisma, { slotAt, buyPriceCents: 100n, sellPriceCents: 101n });
    }

    expect(await repository.deleteOlderThan(cutoff)).toEqual(ok(2));

    const remaining = await prisma.quoteSnapshot.findMany({ orderBy: { slotAt: 'asc' } });
    expect(remaining.map((row) => row.slotAt)).toEqual([
      cutoff,
      new Date('2026-10-27T13:00:00.000Z'),
    ]);
  });

  it('listSince devolve slot_at > instante em ordem ascendente, com os preços', async () => {
    const since = new Date('2026-10-26T13:05:00.000Z');
    for (const [slotAt, cents] of [
      ['2026-10-27T13:00:00.000Z', 43000000n],
      ['2026-10-26T13:00:00.000Z', 42000000n],
      ['2026-10-26T13:10:00.000Z', 42500000n],
      ['2026-10-27T00:00:00.000Z', 42800000n],
    ] as const) {
      await insertQuoteSnapshot(prisma, {
        slotAt: new Date(slotAt),
        buyPriceCents: cents,
        sellPriceCents: cents + 100n,
      });
    }

    const result = await repository.listSince(since);

    if (!result.isOk) throw new Error('esperava ok');
    expect(
      result.value.map((point) => [
        point.slotAt.toISOString(),
        point.buyPrice.centsPerBtc,
        point.sellPrice.centsPerBtc,
      ]),
    ).toEqual([
      ['2026-10-26T13:10:00.000Z', 42500000n, 42500100n],
      ['2026-10-27T00:00:00.000Z', 42800000n, 42800100n],
      ['2026-10-27T13:00:00.000Z', 43000000n, 43000100n],
    ]);
  });
});
