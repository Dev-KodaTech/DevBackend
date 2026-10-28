import { BitcoinAmount, SATS_PER_BTC } from '../../../shared/domain/bitcoin-amount.js';
import {
  redemptionExceedsAvailable,
  type InvalidAmount,
  type RedemptionExceedsAvailable,
} from '../../../shared/domain/domain-error.js';
import { divideCeil, divideFloor } from '../../../shared/domain/integer-math.js';
import type { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import { closeInvestment, createReinvestment, type Investment } from './investment.js';

export type RedemptionPlan = {
  /** Satoshis vendidos à cotação de compra. */
  readonly toSell: BitcoinAmount;
  /** Crédito no saldo: exatamente o valor solicitado (FR-028). */
  readonly credit: Money;
  /** Investimentos consumidos, em ordem FIFO, já com `status = CLOSED` e `closedAt = now`. */
  readonly closedInvestments: readonly Investment[];
  /** Residual da liquidação parcial (no máximo uma por resgate), ou `null`. */
  readonly reinvestment: Investment | null;
};

/**
 * Resgate FIFO com reinvestimento (data-model.md › Resgate FIFO com reinvestimento):
 * `toSell = (amountCents × SATS) ÷↑ price`, exceto `amountCents = available`, que liquida
 * `Σ sats`. `available = (Σ sats × price) ÷↓ SATS` é calculado sobre o total.
 */
export function planRedemption(
  amount: Money,
  buyPrice: BtcPrice,
  activeInvestments: readonly Investment[],
  now: Date,
  reinvestmentId: string,
): Result<RedemptionPlan, RedemptionExceedsAvailable | InvalidAmount> {
  const price = buyPrice.centsPerBtc;
  const totalSats = activeInvestments.reduce((sum, investment) => sum + investment.sats.sats, 0n);
  const available = divideFloor(totalSats * price, SATS_PER_BTC);
  if (amount.cents > available) return err(redemptionExceedsAvailable());

  const toSell =
    amount.cents === available ? totalSats : divideCeil(amount.cents * SATS_PER_BTC, price);

  const ordered = [...activeInvestments].sort((left, right) =>
    left.fifoSequence < right.fifoSequence ? -1 : left.fifoSequence > right.fifoSequence ? 1 : 0,
  );

  const closedInvestments: Investment[] = [];
  let reinvestment: Investment | null = null;
  let remaining = toSell;
  for (const investment of ordered) {
    if (remaining === 0n) break;
    const taken = investment.sats.sats < remaining ? investment.sats.sats : remaining;
    remaining -= taken;
    closedInvestments.push(closeInvestment(investment, now));

    if (taken < investment.sats.sats) {
      const residual = BitcoinAmount.fromSats(investment.sats.sats - taken);
      if (!residual.isOk) return residual;
      const created = createReinvestment(reinvestmentId, investment, residual.value);
      if (!created.isOk) return created;
      reinvestment = created.value;
    }
  }

  const sold = BitcoinAmount.fromSats(toSell);
  if (!sold.isOk) return sold;
  return ok({ toSell: sold.value, credit: amount, closedInvestments, reinvestment });
}
