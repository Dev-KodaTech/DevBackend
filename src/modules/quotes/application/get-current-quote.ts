import { quoteUnavailable, type QuoteUnavailable } from '../../../shared/application/app-error.js';
import type { Clock } from '../../../shared/application/clock.js';
import type { Quote } from '../../../shared/domain/quote.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import type { QuoteCache } from './quote-cache.js';
import type { QuoteProvider } from './quote-provider.js';

/** Idade máxima da cotação usada pela API (FR-018). */
export const QUOTE_MAX_AGE_MS = 60_000;
const LOCK_WAIT_MS = 2_500;
const LOCK_POLL_INTERVAL_MS = 100;

export type Sleep = (ms: number) => Promise<void>;

const defaultSleep: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Cotação atual com idade ≤ 60 s (research.md R8): usa o cache compartilhado; quando ele está
 * velho, apenas o dono do lock busca na fonte e os demais aguardam o cache novo. Dentro do
 * processo, chamadas simultâneas compartilham a mesma promise (single-flight).
 */
export class GetCurrentQuote {
  private inFlight: Promise<Result<Quote, QuoteUnavailable>> | null = null;

  constructor(
    private readonly provider: QuoteProvider,
    private readonly cache: QuoteCache,
    private readonly clock: Clock,
    private readonly sleep: Sleep = defaultSleep,
  ) {}

  execute(): Promise<Result<Quote, QuoteUnavailable>> {
    this.inFlight ??= this.resolve().finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async resolve(): Promise<Result<Quote, QuoteUnavailable>> {
    const cached = await this.freshFromCache();
    if (cached !== null) return ok(cached);

    const lock = await this.cache.tryAcquireRefreshLock();
    // Lock ocupado: outra réplica está buscando; no máximo uma busca por janela.
    if (lock.isOk && lock.value === null) return this.waitForRefresh();

    // Sem Redis para coordenar, o single-flight do processo ainda limita as buscas.
    const token = lock.isOk ? lock.value : null;
    try {
      const fetched = await this.provider.fetchCurrent();
      if (!fetched.isOk) return err(quoteUnavailable());

      await this.cache.setCurrent(fetched.value);
      return fetched;
    } finally {
      if (token !== null) await this.cache.releaseRefreshLock(token);
    }
  }

  private async waitForRefresh(): Promise<Result<Quote, QuoteUnavailable>> {
    for (let waited = 0; waited < LOCK_WAIT_MS; waited += LOCK_POLL_INTERVAL_MS) {
      await this.sleep(LOCK_POLL_INTERVAL_MS);
      const cached = await this.freshFromCache();
      if (cached !== null) return ok(cached);
    }
    return err(quoteUnavailable());
  }

  private async freshFromCache(): Promise<Quote | null> {
    const cached = await this.cache.getCurrent();
    return cached?.isFresh(this.clock.now(), QUOTE_MAX_AGE_MS) === true ? cached : null;
  }
}
