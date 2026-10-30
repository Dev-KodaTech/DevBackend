import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { formatAmountInput, parseAmountPtBr } from '../../../src/domain/amount-input';
import { money } from '../../../src/domain/money';
import { err, ok } from '../../../src/domain/result';

describe('parseAmountPtBr', () => {
  it.each([
    ['1.234,56', 123456n],
    ['1234,56', 123456n],
    ['1234', 123400n],
    ['0,5', 50n],
    ['1.000.000,00', 100000000n],
    ['0,01', 1n],
    ['  10,00  ', 1000n],
    ['999.999.999.999.999,99', 99999999999999999n],
    ['999999999999999', 99999999999999900n],
  ])('%j → %s centavos', (text, cents) => {
    expect(parseAmountPtBr(text)).toEqual(ok(money(cents)));
  });

  it.each(['', '   '])('%j → Empty', (text) => {
    expect(parseAmountPtBr(text)).toEqual(err('Empty'));
  });

  it.each(['10,005', '1,234', '1.234,567'])('%j → TooManyDecimals (sem arredondar)', (text) => {
    expect(parseAmountPtBr(text)).toEqual(err('TooManyDecimals'));
  });

  it.each(['0', '0,00', '0,0', '0.000'])('%j → Zero', (text) => {
    expect(parseAmountPtBr(text)).toEqual(err('Zero'));
  });

  it.each(['-5', 'abc', '1234.56', '1.23', '1,2,3', '12,', 'R$ 10', ',50', '1.2345', '1 000'])(
    '%j → InvalidFormat',
    (text) => {
      expect(parseAmountPtBr(text)).toEqual(err('InvalidFormat'));
    },
  );

  it('aceita 15 dígitos inteiros e recusa 16', () => {
    expect(parseAmountPtBr('1'.repeat(15)).isOk).toBe(true);
    expect(parseAmountPtBr('1'.repeat(16))).toEqual(err('TooLarge'));
    expect(parseAmountPtBr('1.000.000.000.000.000,00')).toEqual(err('TooLarge'));
  });
});

describe('formatAmountInput', () => {
  it('formata com milhar e duas casas', () => {
    expect(formatAmountInput(money(123456n))).toBe('1.234,56');
    expect(formatAmountInput(money(50n))).toBe('0,50');
  });

  it('round-trip: parse(format(m)) = ok(m) para todo valor com até 15 dígitos inteiros', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 1n, max: 10n ** 17n - 1n }), (cents) => {
        expect(parseAmountPtBr(formatAmountInput(money(cents)))).toEqual(ok(money(cents)));
      }),
    );
  });
});
