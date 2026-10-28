import { BitcoinAmount, SATS_PER_BTC } from '../../../shared/domain/bitcoin-amount.js';
import {
  invalidAmount,
  type InsufficientBalance,
  type InvalidAmount,
} from '../../../shared/domain/domain-error.js';
import { divideFloor } from '../../../shared/domain/integer-math.js';
import type { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';

export type PurchaseCalculation = {
  readonly sats: BitcoinAmount;
  readonly newBalance: Money;
};

/**
 * Satoshis comprados com `amount` à cotação de venda: `(amountCents × SATS) ÷↓ price`. Menos de
 * 1 satoshi é `InvalidAmount` (verificado antes do saldo); valor acima do saldo é
 * `InsufficientBalance`.
 */
export function calculatePurchase(
  amount: Money,
  sellPrice: BtcPrice,
  balance: Money,
): Result<PurchaseCalculation, InvalidAmount | InsufficientBalance> {
  const sats = BitcoinAmount.fromSats(
    divideFloor(amount.cents * SATS_PER_BTC, sellPrice.centsPerBtc),
  );
  if (!sats.isOk) return sats;
  if (sats.value.isZero()) return err(invalidAmount());

  const newBalance = balance.subtract(amount);
  if (!newBalance.isOk) return newBalance;

  return ok({ sats: sats.value, newBalance: newBalance.value });
}
