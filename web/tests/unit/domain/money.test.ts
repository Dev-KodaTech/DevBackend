import { describe, expect, it } from 'vitest';
import {
  addMoney,
  compareMoney,
  isZeroMoney,
  money,
  moneyFromDecimalString,
  subtractMoney,
  toDecimalString,
  ZERO_MONEY,
} from '../../../src/domain/money';
import { ok } from '../../../src/domain/result';

describe('moneyFromDecimalString', () => {
  it('converte a string da API em centavos exatos', () => {
    expect(moneyFromDecimalString('1234.56')).toEqual(ok({ cents: 123456n }));
    expect(moneyFromDecimalString('0.00')).toEqual(ok({ cents: 0n }));
    expect(moneyFromDecimalString('999999999999999.99')).toEqual(ok({ cents: 99999999999999999n }));
  });

  it.each(['1234.5', '1,234.56', '-1.00', '1234', '', ' 1.00', '1.000'])('recusa %j', (text) => {
    expect(moneyFromDecimalString(text).isOk).toBe(false);
  });

  it('nunca produz number', () => {
    const result = moneyFromDecimalString('1.10');
    expect(result.isOk && typeof result.value.cents).toBe('bigint');
  });
});

describe('toDecimalString', () => {
  it.each(['0.00', '0.01', '0.10', '1.00', '1234.56', '1000000.00', '999999999999999.99'])(
    'round-trip de %s',
    (text) => {
      const parsed = moneyFromDecimalString(text);
      expect(parsed.isOk && toDecimalString(parsed.value)).toBe(text);
    },
  );

  it('formata centavos com dois dígitos', () => {
    expect(toDecimalString(money(5n))).toBe('0.05');
  });
});

describe('aritmética', () => {
  it('soma e subtrai sem perda', () => {
    expect(addMoney(money(100000n), money(1234n))).toEqual(money(101234n));
    expect(subtractMoney(money(98761n), money(100000n))).toEqual(money(-1239n));
  });

  it('compara', () => {
    expect(compareMoney(money(1n), money(2n))).toBe(-1);
    expect(compareMoney(money(2n), money(2n))).toBe(0);
    expect(compareMoney(money(3n), money(2n))).toBe(1);
  });

  it('identifica zero', () => {
    expect(isZeroMoney(ZERO_MONEY)).toBe(true);
    expect(isZeroMoney(money(1n))).toBe(false);
  });
});
