import { describe, expect, it } from 'vitest';

import {
  calculateGrossValue,
  calculateVariationBasisPoints,
  formatBasisPoints,
} from '../../../../../src/modules/investments/domain/position.js';
import { BitcoinAmount } from '../../../../../src/shared/domain/bitcoin-amount.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import type { Result } from '../../../../../src/shared/domain/result.js';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const btc = (sats: bigint) => unwrap(BitcoinAmount.fromSats(sats));
const price = (centsPerBtc: bigint) => unwrap(BtcPrice.fromCentsPerBtc(centsPerBtc));

describe('calculateGrossValue', () => {
  it('100000 sats a R$ 550.000,00 → R$ 550,00', () => {
    expect(calculateGrossValue(btc(100000n), price(55000000n)).cents).toBe(55000n);
  });

  it('trunca os centavos: (sats × buyNow) ÷↓ SATS', () => {
    // 2310 sats a R$ 432.868,00 → 2310 × 43_286_800 / 10^8 = 999,92… → 999
    expect(calculateGrossValue(btc(2310n), price(43286800n)).cents).toBe(999n);
  });
});

describe('calculateVariationBasisPoints', () => {
  it.each([
    [50000000n, 55000000n, 1000n],
    [50000000n, 49500000n, -100n],
    [40000000n, 50000000n, 2500n],
    [50000000n, 49750000n, -50n],
    [50000000n, 50000000n, 0n],
  ])('compra a %s, cotação atual %s → %s bp', (purchasePrice, buyNow, expected) => {
    expect(calculateVariationBasisPoints(price(purchasePrice), price(buyNow))).toBe(expected);
  });

  it('variação de −1/3 bp trunca em direção a zero (0), não para baixo (−1)', () => {
    // (29999 − 30000) × 10000 / 30000 = −0,33… → 0
    expect(calculateVariationBasisPoints(price(30000n), price(29999n))).toBe(0n);
  });

  it('variação de −4/3 bp trunca para −1, não para −2', () => {
    // (29996 − 30000) × 10000 / 30000 = −1,33… → −1
    expect(calculateVariationBasisPoints(price(30000n), price(29996n))).toBe(-1n);
  });

  it('variação positiva fracionária também trunca: +4/3 bp → 1', () => {
    expect(calculateVariationBasisPoints(price(30000n), price(30004n))).toBe(1n);
  });
});

describe('formatBasisPoints', () => {
  it.each([
    [1000n, '10.00'],
    [-100n, '-1.00'],
    [2500n, '25.00'],
    [-50n, '-0.50'],
    [0n, '0.00'],
    [5n, '0.05'],
    [-123456n, '-1234.56'],
  ])('%s bp → %j', (bp, expected) => {
    expect(formatBasisPoints(bp)).toBe(expected);
  });
});
