import {
  persistenceFailure,
  unauthenticated,
  type PersistenceFailure,
  type Unauthenticated,
} from '../../application/app-error.js';
import type { Clock } from '../../application/clock.js';
import type {
  FinancialTransaction,
  FinancialUnitOfWork,
} from '../../application/financial-unit-of-work.js';
import type { LedgerEntry } from '../../domain/ledger-entry.js';
import { Money } from '../../domain/money.js';
import { err, type Err, type Result } from '../../domain/result.js';
import type { Prisma } from '../../../generated/prisma/client.js';
import { mapPrismaError } from './map-prisma-error.js';
import type { PrismaClient } from './prisma-client.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LockedAccountRow = { id: string; name: string; email: string; balance_cents: bigint };

/** Sentinela lançada para forçar o rollback quando `work` devolve `err`. */
class Rollback<E> extends Error {
  constructor(readonly result: Err<E>) {
    super('rollback');
  }
}

export class PrismaFinancialUnitOfWork implements FinancialUnitOfWork {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly clock: Clock,
  ) {}

  async runForAccount<T, E>(
    accountId: string,
    work: (tx: FinancialTransaction) => Promise<Result<T, E>>,
  ): Promise<Result<T, E | Unauthenticated | PersistenceFailure>> {
    if (!UUID_PATTERN.test(accountId)) return err(unauthenticated());

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const [row] = await tx.$queryRaw<LockedAccountRow[]>`
            SELECT id, name, email, balance_cents FROM accounts WHERE id = ${accountId}::uuid FOR UPDATE`;
          if (row === undefined) return err(unauthenticated());

          const balance = Money.fromCents(row.balance_cents);
          if (!balance.isOk) return err(persistenceFailure());

          const result = await work({
            account: { id: row.id, name: row.name, email: row.email, balance: balance.value },
            setBalance: async (value) => {
              await tx.account.update({
                where: { id: accountId },
                data: { balanceCents: value.cents, updatedAt: this.clock.now() },
              });
            },
            appendLedgerEntry: async (entry) => {
              await tx.ledgerEntry.create({ data: toLedgerRow(entry) });
            },
          });

          if (!result.isOk) throw new Rollback(result);
          return result;
        },
        { maxWait: 5_000, timeout: 10_000 },
      );
    } catch (error) {
      if (error instanceof Rollback) return (error as Rollback<E>).result;
      mapPrismaError(error);
      return err(persistenceFailure());
    }
  }
}

function toLedgerRow(entry: LedgerEntry): Prisma.LedgerEntryUncheckedCreateInput {
  return {
    id: entry.id,
    accountId: entry.accountId,
    operationId: entry.operationId,
    type: entry.type,
    amountCents: entry.amount.cents,
    sats: entry.sats?.sats ?? null,
    priceCents: entry.price?.centsPerBtc ?? null,
    investmentId: entry.investmentId,
    occurredAt: entry.occurredAt,
  };
}
