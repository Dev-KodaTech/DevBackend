import type { PersistenceFailure } from '../../../shared/application/app-error.js';
import type { LedgerEntry } from '../../../shared/domain/ledger-entry.js';
import type { Result } from '../../../shared/domain/result.js';

export interface StatementReader {
  /** Entradas da conta com `occurredAt ∈ [startInclusive, endExclusive)`, por `occurredAt`, `id` ASC. */
  list(
    accountId: string,
    startInclusive: Date,
    endExclusive: Date,
  ): Promise<Result<LedgerEntry[], PersistenceFailure>>;
}
