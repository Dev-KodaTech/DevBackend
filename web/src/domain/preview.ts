import { btc, type BitcoinAmount } from './bitcoin-amount';
import { divideCeil, divideTrunc } from './integer-math';
import type { Quote } from './models';
import type { Money } from './money';

// Estimativas das prévias de compra e venda (data-model.md §4, SC-011). O resultado oficial
// é sempre o devolvido pela API; estes valores nunca o substituem.

const SATOSHIS_PER_BTC = 100_000_000n;

/** Compra: valor ÷ cotação de venda, truncado em 8 casas (nunca arredondado para cima). */
export const estimateBuy = (amount: Money, sellPrice: Money): BitcoinAmount =>
  btc(divideTrunc(amount.cents * SATOSHIS_PER_BTC, sellPrice.cents));

/** Venda: valor ÷ cotação de compra, arredondado para cima em 8 casas. */
export const estimateSell = (amount: Money, buyPrice: Money): BitcoinAmount =>
  btc(divideCeil(amount.cents * SATOSHIS_PER_BTC, buyPrice.cents));

export interface OperationPreview {
  readonly amount: Money;
  /** Cotação de venda (compra) ou de compra (venda) usada na estimativa. */
  readonly quotePrice: Money;
  readonly quotedAt: Date;
  readonly estimatedBtc: BitcoinAmount;
  /** Sempre `false`: a estimativa é rotulada "estimativa, não vinculante". */
  readonly binding: false;
}

export const buildBuyPreview = (amount: Money, quote: Quote): OperationPreview => ({
  amount,
  quotePrice: quote.sellPrice,
  quotedAt: quote.quotedAt,
  estimatedBtc: estimateBuy(amount, quote.sellPrice),
  binding: false,
});

export const buildSellPreview = (amount: Money, quote: Quote): OperationPreview => ({
  amount,
  quotePrice: quote.buyPrice,
  quotedAt: quote.quotedAt,
  estimatedBtc: estimateSell(amount, quote.buyPrice),
  binding: false,
});
