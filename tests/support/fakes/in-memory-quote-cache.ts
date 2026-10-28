import type { QuoteCache } from '../../../src/modules/quotes/application/quote-cache.js';
import type { QuoteSnapshot } from '../../../src/modules/quotes/application/quote-snapshot-repository.js';
import { unexpected, type Unexpected } from '../../../src/shared/application/app-error.js';
import type { Quote } from '../../../src/shared/domain/quote.js';
import { err, ok, type Result } from '../../../src/shared/domain/result.js';

/**
 * Simula `quote:current`, `quote:refresh:lock` (com dono) e `quote:history:24h`; o TTL não é
 * simulado. `failHistory` simula o Redis inacessível para o histórico.
 */
export class InMemoryQuoteCache implements QuoteCache {
  current: Quote | null = null;
  lockOwner: string | null = null;
  readonly writes: Quote[] = [];
  readonly releasedTokens: string[] = [];
  lockAttempts = 0;
  history: QuoteSnapshot[] | null = null;
  historyInvalidations = 0;
  failHistory = false;
  private tokenCounter = 0;

  getCurrent(): Promise<Quote | null> {
    return Promise.resolve(this.current);
  }

  setCurrent(quote: Quote): Promise<Result<void, Unexpected>> {
    this.current = quote;
    this.writes.push(quote);
    return Promise.resolve(ok());
  }

  tryAcquireRefreshLock(): Promise<Result<string | null, Unexpected>> {
    this.lockAttempts += 1;
    if (this.lockOwner !== null) return Promise.resolve(ok(null));

    this.tokenCounter += 1;
    this.lockOwner = `lock-${this.tokenCounter}`;
    return Promise.resolve(ok(this.lockOwner));
  }

  releaseRefreshLock(token: string): Promise<Result<void, Unexpected>> {
    this.releasedTokens.push(token);
    if (this.lockOwner === token) this.lockOwner = null;
    return Promise.resolve(ok());
  }

  getHistory(): Promise<QuoteSnapshot[] | null> {
    return Promise.resolve(this.failHistory ? null : this.history);
  }

  setHistory(points: readonly QuoteSnapshot[]): Promise<Result<void, Unexpected>> {
    if (this.failHistory) return Promise.resolve(err(unexpected()));
    this.history = [...points];
    return Promise.resolve(ok());
  }

  invalidateHistory(): Promise<Result<void, Unexpected>> {
    this.historyInvalidations += 1;
    this.history = null;
    return Promise.resolve(ok());
  }

  /** Simula outra réplica segurando o lock. */
  holdLock(owner = 'other-process'): void {
    this.lockOwner = owner;
  }
}
