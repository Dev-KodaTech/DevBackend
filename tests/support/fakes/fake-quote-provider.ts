import type { QuoteProvider } from '../../../src/modules/quotes/application/quote-provider.js';
import type { Clock } from '../../../src/shared/application/clock.js';
import {
  quoteUnavailable,
  type QuoteUnavailable,
} from '../../../src/shared/application/app-error.js';
import { BtcPrice, Quote } from '../../../src/shared/domain/quote.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';

export type FakeQuote = {
  buyPriceCents: bigint;
  sellPriceCents: bigint;
  /** Ausente → o instante da busca. */
  quotedAt?: Date;
};

const DEFAULT_QUOTE: FakeQuote = { buyPriceCents: 43286800n, sellPriceCents: 43286900n };

/** Cotação configurável; `fetchedAt` vem do relógio. `shouldFail` simula a fonte fora do ar. */
export class FakeQuoteProvider implements QuoteProvider {
  quote: FakeQuote = { ...DEFAULT_QUOTE };
  shouldFail = false;
  /** Atraso (em ms reais) antes de responder, para simular concorrência. */
  delayMs = 0;
  calls = 0;

  constructor(private readonly clock: Pick<Clock, 'now'> = { now: () => new Date() }) {}

  async fetchCurrent(): Promise<Result<Quote, QuoteUnavailable>> {
    this.calls += 1;
    if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
    if (this.shouldFail) return err(quoteUnavailable());

    return ok(buildQuote(this.quote, this.clock.now()));
  }

  reset(): void {
    this.quote = { ...DEFAULT_QUOTE };
    this.shouldFail = false;
    this.delayMs = 0;
    this.calls = 0;
  }
}

export function buildQuote(quote: FakeQuote, fetchedAt: Date): Quote {
  const buyPrice = BtcPrice.fromCentsPerBtc(quote.buyPriceCents);
  const sellPrice = BtcPrice.fromCentsPerBtc(quote.sellPriceCents);
  if (!buyPrice.isOk || !sellPrice.isOk) throw new Error('preço inválido');

  const result = Quote.create({
    buyPrice: buyPrice.value,
    sellPrice: sellPrice.value,
    quotedAt: quote.quotedAt ?? fetchedAt,
    fetchedAt,
  });
  if (!result.isOk) throw new Error('cotação inválida');
  return result.value;
}
