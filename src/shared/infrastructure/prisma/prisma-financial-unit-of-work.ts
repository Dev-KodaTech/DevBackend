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
import type { Investment } from '../../../modules/investments/domain/investment.js';
import { toInvestment } from '../../../modules/investments/infrastructure/investment-row-mapper.js';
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
            nextFifoSequence: async () => {
              const [sequence] = await tx.$queryRaw<{ value: bigint }[]>`
                SELECT nextval('investment_fifo_seq') AS value`;
              if (sequence === undefined) throw new Error('investment_fifo_seq sem valor');
              return sequence.value;
            },
            createInvestment: async (investment) => {
              await tx.investment.create({ data: toInvestmentRow(investment, this.clock.now()) });
            },
            // Lido depois do lock da conta: compras e resgates concorrentes da mesma conta são
            // serializados, então nenhum lote é vendido duas vezes.
            listActiveInvestments: async () => {
              const rows = await tx.investment.findMany({
                where: { accountId, status: 'ACTIVE' },
                orderBy: { fifoSequence: 'asc' },
              });
              return rows.map((row) => {
                const investment = toInvestment(row);
                if (investment === null) throw new Error(`investimento inválido: ${row.id}`);
                return investment;
              });
            },
            // Altera apenas status e closed_at. Deve vir antes da criação do reinvestimento, que
            // reutiliza a fifo_sequence (índice único parcial investments_active_fifo_uq).
            closeInvestment: async (id, closedAt) => {
              const { count } = await tx.investment.updateMany({
                where: { id, accountId, status: 'ACTIVE' },
                data: { status: 'CLOSED', closedAt },
              });
              if (count !== 1) throw new Error(`investimento ativo não encontrado: ${id}`);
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

function toInvestmentRow(
  investment: Investment,
  createdAt: Date,
): Prisma.InvestmentUncheckedCreateInput {
  return {
    id: investment.id,
    accountId: investment.accountId,
    fifoSequence: investment.fifoSequence,
    purchasedAt: investment.purchasedAt,
    investedCents: investment.invested.cents,
    purchasePriceCents: investment.purchasePrice.centsPerBtc,
    sats: investment.sats.sats,
    status: investment.status,
    origin: investment.origin,
    sourceInvestmentId: investment.sourceInvestmentId,
    closedAt: investment.closedAt,
    createdAt,
  };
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
