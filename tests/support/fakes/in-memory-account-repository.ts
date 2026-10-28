import type { AccountRepository } from '../../../src/modules/accounts/application/account-repository.js';
import type { Account } from '../../../src/modules/accounts/domain/account.js';
import { emailAlreadyRegistered } from '../../../src/shared/application/app-error.js';
import { err, ok } from '../../../src/shared/domain/result.js';

/** Contas em memória com unicidade de e-mail (como o índice UNIQUE do banco). */
export class InMemoryAccountRepository implements AccountRepository {
  private readonly accounts = new Map<string, Account>();

  get all(): readonly Account[] {
    return [...this.accounts.values()];
  }

  add(account: Account): void {
    this.accounts.set(account.id, account);
  }

  remove(id: string): void {
    this.accounts.delete(id);
  }

  create(account: Account) {
    if (this.all.some(({ email }) => email === account.email)) {
      return Promise.resolve(err(emailAlreadyRegistered()));
    }
    this.accounts.set(account.id, account);
    return Promise.resolve(ok(account));
  }

  findByEmail(email: string) {
    return Promise.resolve(ok(this.all.find((account) => account.email === email) ?? null));
  }

  existsById(id: string) {
    return Promise.resolve(ok(this.accounts.has(id)));
  }
}
