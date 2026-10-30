import type { BitcoinAmount } from '../bitcoin-amount';
import type { Money } from '../money';

export interface Investment {
  readonly id: string;
  readonly purchasedAt: Date;
  readonly amountInvested: Money;
  readonly btcAmount: BitcoinAmount;
  readonly purchasePrice: Money;
  /** String da API (`"-1.00"`), exibida sem reconversão numérica. */
  readonly priceVariationPercent: string;
  readonly currentGrossValue: Money;
}

export interface Position {
  /** Ordem da API (FIFO, mais antigo primeiro). */
  readonly investments: readonly Investment[];
  readonly quote: { readonly buyPrice: Money; readonly quotedAt: Date };
}
