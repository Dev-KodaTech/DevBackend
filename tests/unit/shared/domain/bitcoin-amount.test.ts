import { describe, expect, it } from 'vitest';

import { BitcoinAmount, SATS_PER_BTC } from '../../../../src/shared/domain/bitcoin-amount.js';

const sats = (value: bigint): BitcoinAmount => {
  const result = BitcoinAmount.fromSats(value);
  if (!result.isOk) throw new Error(`esperava ok para ${value}`);
  return result.value;
};

describe('BitcoinAmount', () => {
  it('SATS_PER_BTC é 10^8', () => {
    expect(SATS_PER_BTC).toBe(100_000_000n);
  });

  it('fromSats aceita zero e rejeita negativo', () => {
    expect(sats(0n).sats).toBe(0n);

    const negative = BitcoinAmount.fromSats(-1n);
    expect(negative.isOk).toBe(false);
    if (!negative.isOk) expect(negative.error).toEqual({ kind: 'InvalidAmount' });
  });

  it('add soma os satoshis', () => {
    expect(sats(100n).add(sats(50n)).sats).toBe(150n);
  });

  it('subtract devolve a diferença ou err quando ficaria negativo', () => {
    const difference = sats(100n).subtract(sats(40n));
    expect(difference.isOk).toBe(true);
    if (difference.isOk) expect(difference.value.sats).toBe(60n);

    const negative = sats(100n).subtract(sats(101n));
    expect(negative.isOk).toBe(false);
    if (!negative.isOk) expect(negative.error).toEqual({ kind: 'InvalidAmount' });
  });

  it('min devolve o menor', () => {
    expect(sats(100n).min(sats(40n)).sats).toBe(40n);
    expect(sats(40n).min(sats(100n)).sats).toBe(40n);
  });

  it('isZero', () => {
    expect(sats(0n).isZero()).toBe(true);
    expect(sats(1n).isZero()).toBe(false);
  });

  it.each([
    [100000n, '0.00100000'],
    [150000000n, '1.50000000'],
    [1n, '0.00000001'],
    [0n, '0.00000000'],
  ])('toDecimalString de %s → "%s"', (value, expected) => {
    expect(sats(value).toDecimalString()).toBe(expected);
  });
});
