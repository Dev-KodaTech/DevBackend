import type { DailyVolume, Position, PurchaseResult, RedemptionResult } from '../../domain/models';
import type { Money } from '../../domain/money';
import type { Result } from '../../domain/result';
import type { ApiError } from '../api-error';

export interface InvestmentGateway {
  /** `NetworkError`/`Timeout` após o envio viram `OutcomeUnknown`. */
  purchase(input: { amount: Money }): Promise<Result<PurchaseResult, ApiError>>;
  /** `NetworkError`/`Timeout` após o envio viram `OutcomeUnknown`. */
  redeem(input: { amount: Money }): Promise<Result<RedemptionResult, ApiError>>;
  listPositions(): Promise<Result<Position, ApiError>>;
  getDailyVolume(): Promise<Result<DailyVolume, ApiError>>;
}
