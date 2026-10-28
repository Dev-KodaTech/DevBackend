import { SATS_PER_BTC, type BitcoinAmount } from '../../../shared/domain/bitcoin-amount.js';
import { formatScaled } from '../../../shared/domain/decimal-format.js';
import { Money } from '../../../shared/domain/money.js';
import type { BtcPrice } from '../../../shared/domain/quote.js';
import { divideFloor } from '../../../shared/domain/integer-math.js';

const BASIS_POINTS = 10_000n;

/** Valor bruto pela cotação de compra atual: `(sats × buyNow) ÷↓ SATS`. */
export function calculateGrossValue(sats: BitcoinAmount, buyPrice: BtcPrice): Money {
  const gross = Money.fromCents(divideFloor(sats.sats * buyPrice.centsPerBtc, SATS_PER_BTC));
  // Operandos não negativos: o resultado nunca é negativo.
  if (!gross.isOk) throw new Error('valor bruto negativo');
  return gross.value;
}

/**
 * Variação em centésimos de por cento: `trunc((buyNow − purchasePrice) × 10000 / purchasePrice)`.
 * A divisão de `bigint` já trunca em direção a zero, inclusive para variações negativas.
 */
export function calculateVariationBasisPoints(purchasePrice: BtcPrice, buyPrice: BtcPrice): bigint {
  return (
    ((buyPrice.centsPerBtc - purchasePrice.centsPerBtc) * BASIS_POINTS) / purchasePrice.centsPerBtc
  );
}

/** `1000` → `"10.00"`, `-50` → `"-0.50"`. */
export function formatBasisPoints(basisPoints: bigint): string {
  const formatted = formatScaled(basisPoints < 0n ? -basisPoints : basisPoints, 2);
  return basisPoints < 0n ? `-${formatted}` : formatted;
}
