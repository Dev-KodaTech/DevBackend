import type { QuoteUnavailable } from '../../../shared/application/app-error.js';
import type { Quote } from '../../../shared/domain/quote.js';
import type { Result } from '../../../shared/domain/result.js';

/** Fonte externa da cotação; `fetchedAt` da cotação devolvida é o instante da busca. */
export interface QuoteProvider {
  fetchCurrent(): Promise<Result<Quote, QuoteUnavailable>>;
}
