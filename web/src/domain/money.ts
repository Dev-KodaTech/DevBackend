import { err, ok, type Result } from './result';

/** Valor em reais como centavos inteiros; nunca `number` (Integridade Financeira). */
export interface Money {
  readonly cents: bigint;
}

const API_MONEY = /^(\d+)\.(\d{2})$/;

export const money = (cents: bigint): Money => ({ cents });

export const ZERO_MONEY: Money = money(0n);

/** Converte a string da API (`"1234.56"`) sem passar por ponto flutuante. */
export const moneyFromDecimalString = (text: string): Result<Money, 'InvalidMoneyString'> => {
  const match = API_MONEY.exec(text);
  if (!match) return err('InvalidMoneyString');
  const [, integer = '', fraction = ''] = match;
  return ok(money(BigInt(integer + fraction)));
};

/** Formato enviado à API: `"1234.56"`. */
export const toDecimalString = ({ cents }: Money): string => {
  const sign = cents < 0n ? '-' : '';
  const digits = (cents < 0n ? -cents : cents).toString().padStart(3, '0');
  return `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`;
};

export const addMoney = (a: Money, b: Money): Money => money(a.cents + b.cents);

export const subtractMoney = (a: Money, b: Money): Money => money(a.cents - b.cents);

export const compareMoney = (a: Money, b: Money): -1 | 0 | 1 =>
  a.cents < b.cents ? -1 : a.cents > b.cents ? 1 : 0;

export const isZeroMoney = (value: Money): boolean => value.cents === 0n;
