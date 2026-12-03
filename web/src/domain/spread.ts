import { subtractMoney, type Money } from './money';
import { shareOf } from './operation-estimates';

export interface Spread {
  /** Cotação de venda − cotação de compra. */
  readonly amount: Money;
  /** O spread sobre a cotação de compra, em pontos-base (para baixo); `null` sem cotação. */
  readonly bp: bigint | null;
}

/** Diferença entre as cotações de venda e de compra (a razão do valor atual começar abaixo). */
export const spreadOf = (buyPrice: Money, sellPrice: Money): Spread => {
  const amount = subtractMoney(sellPrice, buyPrice);
  return { amount, bp: shareOf(amount, buyPrice) };
};
