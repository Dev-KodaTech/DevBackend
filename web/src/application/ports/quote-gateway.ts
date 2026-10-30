import type { HistoryPoint, Quote } from '../../domain/models';
import type { Result } from '../../domain/result';
import type { ApiError } from '../api-error';

export interface QuoteGateway {
  getCurrent(): Promise<Result<Quote, ApiError>>;
  /** Últimas 24 h em ordem ascendente; lista vazia é válida. */
  getHistory(): Promise<Result<HistoryPoint[], ApiError>>;
}
