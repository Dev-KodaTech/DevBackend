import { quoteUnavailable, type QuoteUnavailable } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import { BtcPrice, Quote } from '../../../shared/domain/quote.js';
import { err, type Result } from '../../../shared/domain/result.js';
import type { QuoteProvider } from '../application/quote-provider.js';

const TIMEOUT_MS = 2_000;
const PRICE_PATTERN = /^(\d{1,15})(?:\.(\d+))?$/;
const PAIR = 'BTC-BRL';

export type MercadoBitcoinQuoteProviderOptions = {
  /** `QUOTE_SOURCE_URL` (tickers v4: `GET /api/v4/tickers?symbols=BTC-BRL`). */
  url: string;
  fetch: typeof fetch;
  clock: Clock;
};

type Ticker = { pair?: unknown; buy?: unknown; sell?: unknown; date?: unknown };

/** `"432868.12999999"` → `43286812n`: centavos por truncamento, sem ponto flutuante. */
function priceToCents(value: unknown): bigint | null {
  if (typeof value !== 'string') return null;
  const match = PRICE_PATTERN.exec(value);
  if (match?.[1] === undefined) return null;

  const cents = (match[2] ?? '').padEnd(2, '0').slice(0, 2);
  return BigInt(match[1]) * 100n + BigInt(cents);
}

/** v4 responde com um array de tickers, um por par solicitado em `symbols`. */
function findTicker(body: unknown): Ticker | undefined {
  if (!Array.isArray(body)) return undefined;
  const items: unknown[] = body;
  return items.find(
    (item): item is Ticker =>
      typeof item === 'object' && item !== null && (item as Ticker).pair === PAIR,
  );
}

function parseTicker(body: unknown, fetchedAt: Date): Result<Quote, QuoteUnavailable> {
  const ticker = findTicker(body);
  if (ticker === undefined) return err(quoteUnavailable());

  const { buy, sell, date } = ticker;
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

/** Ticker v4 do Mercado Bitcoin (research.md R7): `buy` → compra, `sell` → venda. */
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
