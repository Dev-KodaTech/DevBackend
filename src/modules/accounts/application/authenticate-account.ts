import {
  unauthenticated,
  type PersistenceFailure,
  type Unauthenticated,
} from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { AccountRepository } from './account-repository.js';

/** Confirma que o `sub` de um token com assinatura válida ainda é uma conta existente. */
export class AuthenticateAccount {
  constructor(private readonly accounts: AccountRepository) {}

  async execute(accountId: string): Promise<Result<string, Unauthenticated | PersistenceFailure>> {
    const exists = await this.accounts.existsById(accountId);
    if (!exists.isOk) return exists;
    return exists.value ? ok(accountId) : err(unauthenticated());
  }
}
