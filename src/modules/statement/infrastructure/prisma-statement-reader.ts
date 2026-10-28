import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import { Money } from '../../../shared/domain/money.js';
import { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { StatementReader } from '../application/statement-reader.js';

type LedgerEntryRow = Awaited<ReturnType<PrismaClient['ledgerEntry']['findMany']>>[number];

/** Leitura simples, sem lock e sem paginação (o intervalo é limitado a 366 dias). */
export class PrismaStatementReader implements StatementReader {
  constructor(private readonly prisma: PrismaClient) {}

  async list(
    accountId: string,
    startInclusive: Date,
    endExclusive: Date,
  ): Promise<Result<LedgerEntry[], PersistenceFailure>> {
    try {
      const rows = await this.prisma.ledgerEntry.findMany({
        where: { accountId, occurredAt: { gte: startInclusive, lt: endExclusive } },
        orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
      });

      const entries: LedgerEntry[] = [];
      for (const row of rows) {
        const entry = toLedgerEntry(row);
        if (entry === null) return err(persistenceFailure());
        entries.push(entry);
      }
      return ok(entries);
    } catch {
      return err(persistenceFailure());
    }
  }
}

/** Reconstrói a entrada pelas fábricas do domínio; `null` se a linha violar os invariantes. */
function toLedgerEntry(row: LedgerEntryRow): LedgerEntry | null {
  const base = {
    id: row.id,
    accountId: row.accountId,
    operationId: row.operationId,
    occurredAt: row.occurredAt,
  };
  const amount = Money.fromCents(row.amountCents);
  if (!amount.isOk) return null;

  if (row.type === 'DEPOSIT') {
    const entry = LedgerEntry.deposit({ ...base, amount: amount.value });
    return entry.isOk ? entry.value : null;
  }

  if (row.sats === null || row.priceCents === null) return null;
  const sats = BitcoinAmount.fromSats(row.sats);
  const price = BtcPrice.fromCentsPerBtc(row.priceCents);
  if (!sats.isOk || !price.isOk) return null;
  const trade = { ...base, amount: amount.value, sats: sats.value, price: price.value };

  if (row.type === 'REDEMPTION') {
    const entry = LedgerEntry.redemption(trade);
    return entry.isOk ? entry.value : null;
  }

  if (row.investmentId === null) return null;
  const entry =
    row.type === 'PURCHASE'
      ? LedgerEntry.purchase({ ...trade, investmentId: row.investmentId })
      : LedgerEntry.reinvestment({ ...trade, investmentId: row.investmentId });
  return entry.isOk ? entry.value : null;
}
