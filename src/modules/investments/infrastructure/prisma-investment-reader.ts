import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { Money } from '../../../shared/domain/money.js';
import { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { InvestmentReader } from '../application/investment-reader.js';
import type { Investment } from '../domain/investment.js';

type InvestmentRow = Awaited<ReturnType<PrismaClient['investment']['findMany']>>[number];

/** Leitura simples, sem lock: devolve os investimentos ativos já confirmados. */
export class PrismaInvestmentReader implements InvestmentReader {
  constructor(private readonly prisma: PrismaClient) {}

  async listActive(accountId: string): Promise<Result<Investment[], PersistenceFailure>> {
    try {
      const rows = await this.prisma.investment.findMany({
        where: { accountId, status: 'ACTIVE' },
        orderBy: { fifoSequence: 'asc' },
      });

      const investments: Investment[] = [];
      for (const row of rows) {
        const investment = toInvestment(row);
        if (investment === null) return err(persistenceFailure());
        investments.push(investment);
      }
      return ok(investments);
    } catch {
      return err(persistenceFailure());
    }
  }
}

function toInvestment(row: InvestmentRow): Investment | null {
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
