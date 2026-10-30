import type { DepositResult } from '../../domain/models';
import type { Money } from '../../domain/money';
import type { Result } from '../../domain/result';
import type { ApiError } from '../api-error';

export interface WalletGateway {
  getBalance(): Promise<Result<{ balance: Money }, ApiError>>;
  /** `NetworkError`/`Timeout` após o envio viram `OutcomeUnknown`. */
  deposit(input: { amount: Money }): Promise<Result<DepositResult, ApiError>>;
}
