import { describe, expect, it } from 'vitest';

import { Money } from '../../../../src/shared/domain/money.js';

const cents = (value: string): bigint => {
  const result = Money.fromDecimalString(value);
  if (!result.isOk) throw new Error(`esperava ok para "${value}"`);
  return result.value.cents;
};

const money = (value: bigint): Money => {
  const result = Money.fromCents(value);
  if (!result.isOk) throw new Error(`esperava ok para ${value}`);
  return result.value;
};

describe('Money.fromDecimalString', () => {
  it.each([
    ['100.50', 10050n],
    ['1', 100n],
    ['1.5', 150n],
    ['0.01', 1n],
    ['999999999999999.99', 99999999999999999n],
  ])('"%s" → %s centavos', (input, expected) => {
    expect(cents(input)).toBe(expected);
  });

  it.each([
    '0',
    '0.00',
    '-1',
    '1e3',
    '10.005',
    '1,00',
    ' 1',
    '01.00',
    'abc',
    '',
    '1.',
    '.5',
    '1000000000000000',
  ])('rejeita "%s" com InvalidAmount', (input) => {
    const result = Money.fromDecimalString(input);

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error).toEqual({ kind: 'InvalidAmount' });
  });
});

describe('Money', () => {
  it('fromCents aceita zero e rejeita negativo', () => {
    expect(money(0n).cents).toBe(0n);

    const negative = Money.fromCents(-1n);
    expect(negative.isOk).toBe(false);
    if (!negative.isOk) expect(negative.error).toEqual({ kind: 'InvalidAmount' });
  });

  it('add soma os centavos', () => {
    expect(money(10050n).add(money(50n)).cents).toBe(10100n);
  });

  it('subtract devolve a diferença', () => {
    const result = money(10050n).subtract(money(50n));

    expect(result.isOk).toBe(true);
    if (result.isOk) expect(result.value.cents).toBe(10000n);
  });

  it('subtract que resultaria negativo → err', () => {
    const result = money(100n).subtract(money(101n));

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error).toEqual({ kind: 'InsufficientBalance' });
  });

  it('isGreaterThan compara os valores', () => {
    expect(money(101n).isGreaterThan(money(100n))).toBe(true);
    expect(money(100n).isGreaterThan(money(100n))).toBe(false);
    expect(money(99n).isGreaterThan(money(100n))).toBe(false);
  });

  it.each([
    [10050n, '100.50'],
    [5n, '0.05'],
    [0n, '0.00'],
    [100n, '1.00'],
    [99999999999999999n, '999999999999999.99'],
  ])('toDecimalString de %s → "%s"', (value, expected) => {
    expect(money(value).toDecimalString()).toBe(expected);
  });
});
