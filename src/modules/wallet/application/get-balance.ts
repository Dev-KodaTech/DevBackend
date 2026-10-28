import type { PersistenceFailure, Unauthenticated } from '../../../shared/application/app-error.js';
import type { Money } from '../../../shared/domain/money.js';
import { ok, type Result } from '../../../shared/domain/result.js';
import type { BalanceReader } from './balance-reader.js';

export type GetBalanceInput = { readonly accountId: string };

export type GetBalanceOutput = { readonly balance: Money };

export class GetBalance {
  constructor(private readonly balanceReader: BalanceReader) {}

  async execute(
    input: GetBalanceInput,
  ): Promise<Result<GetBalanceOutput, Unauthenticated | PersistenceFailure>> {
    const balance = await this.balanceReader.getBalance(input.accountId);
    if (!balance.isOk) return balance;
    return ok({ balance: balance.value });
  }
}
