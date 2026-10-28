import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { SatsVolume, VolumeReader } from '../application/volume-reader.js';

/** Agregação por `type` sobre o índice `(type, occurred_at)`. */
export class PrismaVolumeReader implements VolumeReader {
  constructor(private readonly prisma: PrismaClient) {}

  async sumSats(
    startInclusive: Date,
    endExclusive: Date,
  ): Promise<Result<SatsVolume, PersistenceFailure>> {
    try {
      const groups = await this.prisma.ledgerEntry.groupBy({
        by: ['type'],
        where: {
          type: { in: ['PURCHASE', 'REDEMPTION'] },
          occurredAt: { gte: startInclusive, lt: endExclusive },
        },
        _sum: { sats: true },
      });

      const sumOf = (type: 'PURCHASE' | 'REDEMPTION') =>
        BitcoinAmount.fromSats(groups.find((group) => group.type === type)?._sum.sats ?? 0n);
      const bought = sumOf('PURCHASE');
      const sold = sumOf('REDEMPTION');
      if (!bought.isOk || !sold.isOk) return err(persistenceFailure());

      return ok({ bought: bought.value, sold: sold.value });
    } catch {
      return err(persistenceFailure());
    }
  }
}
