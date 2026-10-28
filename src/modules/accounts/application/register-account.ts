import type {
  EmailAlreadyRegistered,
  PersistenceFailure,
} from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { IdGenerator } from '../../../shared/application/id-generator.js';
import { Money } from '../../../shared/domain/money.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import { normalizeEmail } from '../domain/account.js';
import type { AccountRepository } from './account-repository.js';
import type { PasswordHasher } from './password-hasher.js';

export type RegisterAccountInput = {
  readonly name: string;
  readonly email: string;
  readonly password: string;
};

/** Conta criada, sem nenhuma credencial. */
export type RegisteredAccount = {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly createdAt: Date;
};

export class RegisterAccount {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly idGenerator: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(
    input: RegisterAccountInput,
  ): Promise<Result<RegisteredAccount, EmailAlreadyRegistered | PersistenceFailure>> {
    const created = await this.accounts.create({
      id: this.idGenerator.next(),
      name: input.name.trim(),
      email: normalizeEmail(input.email),
      passwordHash: await this.passwordHasher.hash(input.password),
      balance: Money.ZERO,
      createdAt: this.clock.now(),
    });
    if (!created.isOk) return created;

    const { id, name, email, createdAt } = created.value;
    return ok({ id, name, email, createdAt });
  }
}
