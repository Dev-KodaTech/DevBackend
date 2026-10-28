import {
  persistenceFailure,
  unauthenticated,
  type PersistenceFailure,
  type Unauthenticated,
} from '../../../shared/application/app-error.js';
import { Money } from '../../../shared/domain/money.js';
import { err, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { BalanceReader } from '../application/balance-reader.js';

/** Leitura simples, sem lock: devolve o último saldo confirmado. */
export class PrismaBalanceReader implements BalanceReader {
  constructor(private readonly prisma: PrismaClient) {}

  async getBalance(
    accountId: string,
  ): Promise<Result<Money, Unauthenticated | PersistenceFailure>> {
    try {
      const row = await this.prisma.account.findUnique({
        where: { id: accountId },
        select: { balanceCents: true },
      });
      if (row === null) return err(unauthenticated());

      const balance = Money.fromCents(row.balanceCents);
      return balance.isOk ? balance : err(persistenceFailure());
    } catch {
      return err(persistenceFailure());
    }
  }
}
