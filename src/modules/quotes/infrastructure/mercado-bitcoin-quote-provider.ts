import { quoteUnavailable, type QuoteUnavailable } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import { BtcPrice, Quote } from '../../../shared/domain/quote.js';
import { err, type Result } from '../../../shared/domain/result.js';
import type { QuoteProvider } from '../application/quote-provider.js';

const TIMEOUT_MS = 2_000;
const PRICE_PATTERN = /^(\d{1,15})(?:\.(\d+))?$/;

export type MercadoBitcoinQuoteProviderOptions = {
  /** `QUOTE_SOURCE_URL` (ticker v3: `GET /api/BTC/ticker/`). */
  url: string;
  fetch: typeof fetch;
  clock: Clock;
};

type Ticker = { buy?: unknown; sell?: unknown; date?: unknown };

/** `"432868.12999999"` → `43286812n`: centavos por truncamento, sem ponto flutuante. */
function priceToCents(value: unknown): bigint | null {
  if (typeof value !== 'string') return null;
  const match = PRICE_PATTERN.exec(value);
  if (match?.[1] === undefined) return null;

  const cents = (match[2] ?? '').padEnd(2, '0').slice(0, 2);
  return BigInt(match[1]) * 100n + BigInt(cents);
}

function parseTicker(body: unknown, fetchedAt: Date): Result<Quote, QuoteUnavailable> {
  const ticker =
    typeof body === 'object' && body !== null && 'ticker' in body ? body.ticker : undefined;
  if (typeof ticker !== 'object' || ticker === null) return err(quoteUnavailable());

  const { buy, sell, date } = ticker as Ticker;
  const buyCents = priceToCents(buy);
  const sellCents = priceToCents(sell);
  if (buyCents === null || sellCents === null) return err(quoteUnavailable());
  if (typeof date !== 'number' || !Number.isSafeInteger(date) || date <= 0) {
    return err(quoteUnavailable());
  }

  const buyPrice = BtcPrice.fromCentsPerBtc(buyCents);
  const sellPrice = BtcPrice.fromCentsPerBtc(sellCents);
  if (!buyPrice.isOk || !sellPrice.isOk) return err(quoteUnavailable());

  const quote = Quote.create({
    buyPrice: buyPrice.value,
    sellPrice: sellPrice.value,
    quotedAt: new Date(date * 1000),
    fetchedAt,
  });
  return quote.isOk ? quote : err(quoteUnavailable());
}

/** Ticker do Mercado Bitcoin (research.md R7): `ticker.buy` → compra, `ticker.sell` → venda. */
export class MercadoBitcoinQuoteProvider implements QuoteProvider {
  constructor(private readonly options: MercadoBitcoinQuoteProviderOptions) {}

  async fetchCurrent(): Promise<Result<Quote, QuoteUnavailable>> {
    try {
      const response = await this.options.fetch(this.options.url, {
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) return err(quoteUnavailable());

      const body: unknown = await response.json();
      return parseTicker(body, this.options.clock.now());
    } catch {
      return err(quoteUnavailable());
    }
  }
}
