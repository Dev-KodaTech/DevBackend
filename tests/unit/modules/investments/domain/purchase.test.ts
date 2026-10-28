import { describe, expect, it } from 'vitest';

import { calculatePurchase } from '../../../../../src/modules/investments/domain/purchase.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { BtcPrice } from '../../../../../src/shared/domain/quote.js';
import type { Result } from '../../../../../src/shared/domain/result.js';

const unwrap = <T>(result: Result<T, unknown>): T => {
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return result.value;
};
const money = (cents: bigint) => unwrap(Money.fromCents(cents));
const price = (centsPerBtc: bigint) => unwrap(BtcPrice.fromCentsPerBtc(centsPerBtc));

describe('calculatePurchase', () => {
  it('R$ 500,00 a R$ 500.000,00 com saldo R$ 1.000,00 → 100000 sats e saldo R$ 500,00', () => {
    const result = unwrap(calculatePurchase(money(50000n), price(50000000n), money(100000n)));

    expect(result.sats.sats).toBe(100000n);
    expect(result.newBalance.cents).toBe(50000n);
  });

  it('trunca os satoshis: (amountCents × SATS) ÷↓ price', () => {
    // R$ 10,00 a R$ 432.869,00 → 1_000 × 10^8 / 43_286_900 = 2310,16… → 2310
    const result = unwrap(calculatePurchase(money(1000n), price(43286900n), money(1000n)));

    expect(result.sats.sats).toBe(2310n);
    expect(result.newBalance.cents).toBe(0n);
  });

  it('menos de 1 satoshi (R$ 0,01 a R$ 2.000.000,00) → InvalidAmount', () => {
    const result = calculatePurchase(money(1n), price(200000000n), money(100000n));

    expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
  });

  it('menos de 1 satoshi tem precedência sobre saldo insuficiente', () => {
    const result = calculatePurchase(money(1n), price(200000000n), money(0n));

    expect(result).toEqual({ isOk: false, error: { kind: 'InvalidAmount' } });
  });

  it('valor acima do saldo (10001n com saldo 10000n) → InsufficientBalance', () => {
    const result = calculatePurchase(money(10001n), price(50000000n), money(10000n));

    expect(result).toEqual({ isOk: false, error: { kind: 'InsufficientBalance' } });
  });

  it('valor igual ao saldo → saldo zerado', () => {
    const result = unwrap(calculatePurchase(money(10000n), price(50000000n), money(10000n)));

    expect(result.newBalance.cents).toBe(0n);
    expect(result.sats.sats).toBe(20000n);
  });
});
