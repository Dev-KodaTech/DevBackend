import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { IdGenerator } from '../../../shared/application/id-generator.js';
import { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type {
  QuoteSnapshot,
  QuoteSnapshotRepository,
} from '../application/quote-snapshot-repository.js';

/** Slots de 10 min em 24 h. */
const MAX_HISTORY_POINTS = 144;

type QuoteSnapshotRow = {
  slotAt: Date;
  buyPriceCents: bigint;
  sellPriceCents: bigint;
  quotedAt: Date;
};

function toSnapshot(row: QuoteSnapshotRow): QuoteSnapshot | null {
  const buyPrice = BtcPrice.fromCentsPerBtc(row.buyPriceCents);
  const sellPrice = BtcPrice.fromCentsPerBtc(row.sellPriceCents);
  if (!buyPrice.isOk || !sellPrice.isOk) return null;
  return {
    slotAt: row.slotAt,
    buyPrice: buyPrice.value,
    sellPrice: sellPrice.value,
    quotedAt: row.quotedAt,
  };
}

/** `quote_snapshots` com `slot_at` único (research.md R9). */
export class PrismaQuoteSnapshotRepository implements QuoteSnapshotRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async insertIgnoringDuplicate(
    snapshot: QuoteSnapshot,
  ): Promise<Result<void, PersistenceFailure>> {
    try {
      // `skipDuplicates` → `ON CONFLICT DO NOTHING`.
      await this.prisma.quoteSnapshot.createMany({
        data: {
          id: this.idGenerator.next(),
          slotAt: snapshot.slotAt,
          buyPriceCents: snapshot.buyPrice.centsPerBtc,
          sellPriceCents: snapshot.sellPrice.centsPerBtc,
          quotedAt: snapshot.quotedAt,
          createdAt: this.clock.now(),
        },
        skipDuplicates: true,
      });
      return ok();
    } catch {
      return err(persistenceFailure());
    }
  }

  async listSince(instant: Date): Promise<Result<QuoteSnapshot[], PersistenceFailure>> {
    try {
      const rows = await this.prisma.quoteSnapshot.findMany({
        where: { slotAt: { gt: instant } },
        orderBy: { slotAt: 'asc' },
        take: MAX_HISTORY_POINTS,
        select: { slotAt: true, buyPriceCents: true, sellPriceCents: true, quotedAt: true },
      });

      const snapshots: QuoteSnapshot[] = [];
      for (const row of rows) {
        const snapshot = toSnapshot(row);
        if (snapshot === null) return err(persistenceFailure());
        snapshots.push(snapshot);
      }
      return ok(snapshots);
    } catch {
      return err(persistenceFailure());
    }
  }

  async deleteOlderThan(cutoff: Date): Promise<Result<number, PersistenceFailure>> {
    try {
      const { count } = await this.prisma.quoteSnapshot.deleteMany({
        where: { slotAt: { lt: cutoff } },
      });
      return ok(count);
    } catch {
      return err(persistenceFailure());
    }
  }
}
