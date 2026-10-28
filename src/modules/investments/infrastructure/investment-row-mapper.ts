import { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { Money } from '../../../shared/domain/money.js';
import { BtcPrice } from '../../../shared/domain/quote.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { Investment } from '../domain/investment.js';

export type InvestmentRow = Awaited<ReturnType<PrismaClient['investment']['findMany']>>[number];

/** Converte a linha do banco na entidade; `null` se algum valor violar os invariantes. */
export function toInvestment(row: InvestmentRow): Investment | null {
  const invested = Money.fromCents(row.investedCents);
  const purchasePrice = BtcPrice.fromCentsPerBtc(row.purchasePriceCents);
  const sats = BitcoinAmount.fromSats(row.sats);
  if (!invested.isOk || !purchasePrice.isOk || !sats.isOk) return null;

  return {
    id: row.id,
    accountId: row.accountId,
    fifoSequence: row.fifoSequence,
    purchasedAt: row.purchasedAt,
    invested: invested.value,
    purchasePrice: purchasePrice.value,
    sats: sats.value,
    status: row.status,
    origin: row.origin,
    sourceInvestmentId: row.sourceInvestmentId,
    closedAt: row.closedAt,
  };
}
