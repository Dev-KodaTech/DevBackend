import {
  persistenceFailure,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { InvestmentReader } from '../application/investment-reader.js';
import type { Investment } from '../domain/investment.js';
import { toInvestment } from './investment-row-mapper.js';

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
