import { formatScaled } from './decimal-format.js';
import {
  insufficientBalance,
  invalidAmount,
  type InsufficientBalance,
  type InvalidAmount,
} from './domain-error.js';
import { err, ok, type Result } from './result.js';

const DECIMAL_PATTERN = /^(0|[1-9]\d{0,14})(\.\d{1,2})?$/;

/** Valor em reais, representado em centavos (`cents ≥ 0`). */
export class Money {
  static readonly ZERO = new Money(0n);

  private constructor(readonly cents: bigint) {}

  static fromCents(cents: bigint): Result<Money, InvalidAmount> {
    return cents < 0n ? err(invalidAmount()) : ok(new Money(cents));
  }

  /** Converte a entrada da API (`"100.50"`) sem ponto flutuante; zero é rejeitado. */
  static fromDecimalString(value: string): Result<Money, InvalidAmount> {
    if (!DECIMAL_PATTERN.test(value)) return err(invalidAmount());

    const [integerPart = '', fractionPart = ''] = value.split('.');
    const cents = BigInt(integerPart) * 100n + BigInt(fractionPart.padEnd(2, '0'));

    return cents === 0n ? err(invalidAmount()) : ok(new Money(cents));
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  subtract(other: Money): Result<Money, InsufficientBalance> {
    const cents = this.cents - other.cents;
    return cents < 0n ? err(insufficientBalance()) : ok(new Money(cents));
  }

  isGreaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }

  isZero(): boolean {
    return this.cents === 0n;
  }

  toDecimalString(): string {
    return formatScaled(this.cents, 2);
  }
}
