import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { Result } from '../../../shared/domain/result.js';
import type { Investment } from '../domain/investment.js';

export interface InvestmentReader {
  /** Investimentos `ACTIVE` da conta, ordenados por `fifoSequence` ascendente. */
  listActive(accountId: string): Promise<Result<Investment[], PersistenceFailure>>;
}
