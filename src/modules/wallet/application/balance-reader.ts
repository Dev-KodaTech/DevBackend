import type { PersistenceFailure, Unauthenticated } from '../../../shared/application/app-error.js';
import type { Money } from '../../../shared/domain/money.js';
import type { Result } from '../../../shared/domain/result.js';

export interface BalanceReader {
  /** Conta inexistente → `Unauthenticated` (o token aponta para uma conta que não existe mais). */
  getBalance(accountId: string): Promise<Result<Money, Unauthenticated | PersistenceFailure>>;
}
