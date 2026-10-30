import type { QuoteGateway } from '../../application/ports';
import { mapResult } from '../../domain/result';
import type { HttpClient } from '../http/http-client';
import { currentQuoteResponse, quoteHistoryResponse } from '../schemas';

export const createQuoteGateway = (http: HttpClient): QuoteGateway => ({
  getCurrent: () =>
    http.request({
      method: 'GET',
      path: '/quotes/current',
      schema: currentQuoteResponse,
      expectedStatus: 200,
      auth: true,
    }),

  getHistory: async () =>
    mapResult(
      await http.request({
        method: 'GET',
        path: '/quotes/history',
        schema: quoteHistoryResponse,
        expectedStatus: 200,
        auth: true,
      }),
      ({ points }) => points,
    ),
});
