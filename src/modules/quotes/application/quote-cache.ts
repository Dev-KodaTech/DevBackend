import type { Unexpected } from '../../../shared/application/app-error.js';
import type { Quote } from '../../../shared/domain/quote.js';
import type { Result } from '../../../shared/domain/result.js';

/** Cotação atual compartilhada entre réplicas e lock de atualização (anti-thundering-herd). */
export interface QuoteCache {
  /** Cache ausente, ilegível ou inacessível → `null`. */
  getCurrent(): Promise<Quote | null>;
  setCurrent(quote: Quote): Promise<Result<void, Unexpected>>;
  /** Token do dono quando obteve o lock; `null` quando outro processo já o detém. */
  tryAcquireRefreshLock(): Promise<Result<string | null, Unexpected>>;
  /** Só remove o lock se ele ainda pertencer a `token`. */
  releaseRefreshLock(token: string): Promise<Result<void, Unexpected>>;
}
