import type {
  EmailAlreadyRegistered,
  PersistenceFailure,
} from '../../../shared/application/app-error.js';
import type { Result } from '../../../shared/domain/result.js';
import type { Account } from '../domain/account.js';

export interface AccountRepository {
  create(account: Account): Promise<Result<Account, EmailAlreadyRegistered | PersistenceFailure>>;
  /** `email` já normalizado. */
  findByEmail(email: string): Promise<Result<Account | null, PersistenceFailure>>;
  existsById(id: string): Promise<Result<boolean, PersistenceFailure>>;
}
