import {
  emailAlreadyRegistered,
  persistenceFailure,
  type EmailAlreadyRegistered,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { Money } from '../../../shared/domain/money.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import { mapPrismaError } from '../../../shared/infrastructure/prisma/map-prisma-error.js';
import type { PrismaClient } from '../../../shared/infrastructure/prisma/prisma-client.js';
import type { AccountRepository } from '../application/account-repository.js';
import type { Account } from '../domain/account.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type AccountRow = {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  balanceCents: bigint;
  createdAt: Date;
};

function toAccount(row: AccountRow): Result<Account, PersistenceFailure> {
  const balance = Money.fromCents(row.balanceCents);
  if (!balance.isOk) return err(persistenceFailure());
  const { id, name, email, passwordHash, createdAt } = row;
  return ok({ id, name, email, passwordHash, balance: balance.value, createdAt });
}

/** Erros são devolvidos sem a exceção original para que o `passwordHash` nunca chegue ao log. */
export class PrismaAccountRepository implements AccountRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async create(
    account: Account,
  ): Promise<Result<Account, EmailAlreadyRegistered | PersistenceFailure>> {
    try {
      const row = await this.prisma.account.create({
        data: {
          id: account.id,
          name: account.name,
          email: account.email,
          passwordHash: account.passwordHash,
          balanceCents: account.balance.cents,
          createdAt: account.createdAt,
          updatedAt: account.createdAt,
        },
      });
      return toAccount(row);
    } catch (error) {
      const mapped = mapPrismaError(error);
      if (mapped.kind === 'UniqueViolation' && mapped.target.includes('email')) {
        return err(emailAlreadyRegistered());
      }
      return err(persistenceFailure());
    }
  }

  async findByEmail(email: string): Promise<Result<Account | null, PersistenceFailure>> {
    try {
      const row = await this.prisma.account.findUnique({ where: { email } });
      return row === null ? ok(null) : toAccount(row);
    } catch {
      return err(persistenceFailure());
    }
  }

  async existsById(id: string): Promise<Result<boolean, PersistenceFailure>> {
    if (!UUID_PATTERN.test(id)) return ok(false);

    try {
      const row = await this.prisma.account.findUnique({ where: { id }, select: { id: true } });
      return ok(row !== null);
    } catch {
      return err(persistenceFailure());
    }
  }
}
