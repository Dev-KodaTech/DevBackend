import { formatScaled } from './decimal-format.js';
import { invalidAmount, type InvalidAmount } from './domain-error.js';
import { err, ok, type Result } from './result.js';

export const SATS_PER_BTC = 100_000_000n;

/** Quantidade de bitcoin, representada em satoshis (`sats ≥ 0`). */
export class BitcoinAmount {
  static readonly ZERO = new BitcoinAmount(0n);

  private constructor(readonly sats: bigint) {}

  static fromSats(sats: bigint): Result<BitcoinAmount, InvalidAmount> {
    return sats < 0n ? err(invalidAmount()) : ok(new BitcoinAmount(sats));
  }

  add(other: BitcoinAmount): BitcoinAmount {
    return new BitcoinAmount(this.sats + other.sats);
  }

  subtract(other: BitcoinAmount): Result<BitcoinAmount, InvalidAmount> {
    const sats = this.sats - other.sats;
    return sats < 0n ? err(invalidAmount()) : ok(new BitcoinAmount(sats));
  }

  min(other: BitcoinAmount): BitcoinAmount {
    return this.sats <= other.sats ? this : other;
  }

  isZero(): boolean {
    return this.sats === 0n;
  }

  toDecimalString(): string {
    return formatScaled(this.sats, 8);
  }
}
