import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import { problemResponses } from '../../../../shared/interface/http/schemas/problem-responses.js';
import type { GetCurrentQuote } from '../../application/get-current-quote.js';
import type { GetQuoteHistory } from '../../application/get-quote-history.js';
import { currentQuoteResponse, quoteHistoryResponse } from './quote-schemas.js';

export type QuoteRoutesDependencies = {
  getCurrentQuote: GetCurrentQuote;
  getQuoteHistory: GetQuoteHistory;
};

export function registerQuoteRoutes(app: FastifyInstance, deps: QuoteRoutesDependencies): void {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/v1/quotes/current',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['quotes'],
        summary: 'Cotação atual do bitcoin (idade ≤ 60 s)',
        security: [{ bearerAuth: [] }],
        response: { 200: currentQuoteResponse, ...problemResponses(401, 503) },
      },
    },
    async (request, reply) => {
      const result = await deps.getCurrentQuote.execute();
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { buyPrice, sellPrice, quotedAt } = result.value;
      return reply.send({
        buyPrice: buyPrice.toDecimalString(),
        sellPrice: sellPrice.toDecimalString(),
        quotedAt: quotedAt.toISOString(),
      });
    },
  );

  routes.get(
    '/v1/quotes/history',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['quotes'],
        summary: 'Histórico de cotação das últimas 24 h (slots de 10 min)',
        security: [{ bearerAuth: [] }],
        response: { 200: quoteHistoryResponse, ...problemResponses(401) },
      },
    },
    async (request, reply) => {
      const result = await deps.getQuoteHistory.execute();
      if (!result.isOk) return sendProblem(reply, request, result.error);

      return reply.send({
        points: result.value.map((point) => ({
          slotAt: point.slotAt.toISOString(),
          buyPrice: point.buyPrice.toDecimalString(),
          sellPrice: point.sellPrice.toDecimalString(),
        })),
      });
    },
  );
}
