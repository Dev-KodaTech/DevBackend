import { formatMoney } from './format';
import { money, type Money } from './money';
import { err, ok, type Result } from './result';

export type AmountInputError = 'Empty' | 'TooManyDecimals' | 'Zero' | 'InvalidFormat' | 'TooLarge';

// Ponto só como separador de milhar (seguido de exatamente 3 dígitos); vírgula decimal.
const INTEGER = String.raw`(\d{1,3}(?:\.\d{3})+|\d+)`;
const VALID = new RegExp(String.raw`^${INTEGER}(?:,(\d{1,2}))?$`);
const TOO_MANY_DECIMALS = new RegExp(String.raw`^${INTEGER},\d{3,}$`);
const MAX_INTEGER_DIGITS = 15;

/** Valor em reais digitado em pt-BR → centavos exatos, sem float e sem arredondar. */
export const parseAmountPtBr = (text: string): Result<Money, AmountInputError> => {
  const input = text.trim();
  if (input === '') return err('Empty');
  if (TOO_MANY_DECIMALS.test(input)) return err('TooManyDecimals');

  const match = VALID.exec(input);
  if (!match) return err('InvalidFormat');

  const [, groupedInteger = '', fraction = ''] = match;
  const integer = groupedInteger.replaceAll('.', '').replace(/^0+(?=\d)/, '');
  if (integer.length > MAX_INTEGER_DIGITS) return err('TooLarge');

  const cents = BigInt(integer + fraction.padEnd(2, '0'));
  return cents === 0n ? err('Zero') : ok(money(cents));
};

/** `Money` → texto do campo (`1.234,56`), inverso de `parseAmountPtBr`. */
export const formatAmountInput = (value: Money): string => formatMoney(value).replace('R$ ', '');
