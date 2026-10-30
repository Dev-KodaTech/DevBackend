import type { BitcoinAmount } from '../bitcoin-amount';
import type { Money } from '../money';

// Dados oficiais devolvidos pela API, exibidos sem alteração (data-model.md §5).

export interface DepositResult {
  readonly id: string;
  readonly amount: Money;
  readonly balance: Money;
  readonly occurredAt: Date;
}

export interface PurchaseResult {
  readonly investmentId: string;
  readonly amountInvested: Money;
  readonly btcAmount: BitcoinAmount;
  readonly price: Money;
  readonly purchasedAt: Date;
  readonly balance: Money;
}

export interface Reinvestment {
  readonly investmentId: string;
  readonly btcAmount: BitcoinAmount;
  readonly amountInvested: Money;
  readonly price: Money;
  readonly purchasedAt: Date;
}

export interface RedemptionResult {
  readonly redemptionId: string;
  readonly amountRedeemed: Money;
  readonly btcSold: BitcoinAmount;
  readonly price: Money;
  readonly occurredAt: Date;
  readonly balance: Money;
  readonly closedInvestmentIds: readonly string[];
  /** `null` quando não houve liquidação parcial. */
  readonly reinvestment: Reinvestment | null;
}
