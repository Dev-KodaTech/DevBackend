import type { Unexpected } from '../../../shared/application/app-error.js';
import type { Quote } from '../../../shared/domain/quote.js';
import type { Result } from '../../../shared/domain/result.js';
import type { QuoteSnapshot } from './quote-snapshot-repository.js';

/**
 * Cotação atual compartilhada entre réplicas, lock de atualização (anti-thundering-herd) e
 * histórico de 24 h.
 */
export interface QuoteCache {
  /** Cache ausente, ilegível ou inacessível → `null`. */
  getCurrent(): Promise<Quote | null>;
  setCurrent(quote: Quote): Promise<Result<void, Unexpected>>;
  /** Token do dono quando obteve o lock; `null` quando outro processo já o detém. */
  tryAcquireRefreshLock(): Promise<Result<string | null, Unexpected>>;
  /** Só remove o lock se ele ainda pertencer a `token`. */
  releaseRefreshLock(token: string): Promise<Result<void, Unexpected>>;
  /** Histórico ausente, ilegível ou inacessível → `null`. */
  getHistory(): Promise<QuoteSnapshot[] | null>;
  setHistory(points: readonly QuoteSnapshot[]): Promise<Result<void, Unexpected>>;
  invalidateHistory(): Promise<Result<void, Unexpected>>;
}
