import { formatScaled } from './decimal-format.js';
import { invalidAmount, type InvalidAmount } from './domain-error.js';
import { err, ok, type Result } from './result.js';

/** Cotação inválida recebida da fonte; os adapters a convertem em `QuoteUnavailable`. */
export type InvalidQuote = { readonly kind: 'InvalidQuote' };

/** Preço de 1 BTC em centavos de real (`centsPerBtc > 0`). */
export class BtcPrice {
  private constructor(readonly centsPerBtc: bigint) {}

  static fromCentsPerBtc(centsPerBtc: bigint): Result<BtcPrice, InvalidAmount> {
    return centsPerBtc <= 0n ? err(invalidAmount()) : ok(new BtcPrice(centsPerBtc));
  }

  toDecimalString(): string {
    return formatScaled(this.centsPerBtc, 2);
  }
}

type QuoteProps = {
  /** Cotação de compra: a plataforma compra do cliente (resgate e posição). */
  readonly buyPrice: BtcPrice;
  /** Cotação de venda: a plataforma vende ao cliente (compra). */
  readonly sellPrice: BtcPrice;
  readonly quotedAt: Date;
  readonly fetchedAt: Date;
};

export class Quote {
  readonly buyPrice: BtcPrice;
  readonly sellPrice: BtcPrice;
  readonly quotedAt: Date;
  readonly fetchedAt: Date;

  private constructor(props: QuoteProps) {
    this.buyPrice = props.buyPrice;
    this.sellPrice = props.sellPrice;
    this.quotedAt = props.quotedAt;
    this.fetchedAt = props.fetchedAt;
  }

  static create(props: QuoteProps): Result<Quote, InvalidQuote> {
    if (props.buyPrice.centsPerBtc > props.sellPrice.centsPerBtc) {
      return err({ kind: 'InvalidQuote' });
    }
    return ok(new Quote(props));
  }

  /** A idade é medida a partir de `fetchedAt` (quando a cotação foi obtida da fonte). */
  isFresh(now: Date, maxAgeMs: number): boolean {
    return now.getTime() - this.fetchedAt.getTime() <= maxAgeMs;
  }
}
