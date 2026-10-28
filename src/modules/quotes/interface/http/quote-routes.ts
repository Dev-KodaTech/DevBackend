import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import type { GetCurrentQuote } from '../../application/get-current-quote.js';
import { currentQuoteResponse } from './quote-schemas.js';

export type QuoteRoutesDependencies = {
  getCurrentQuote: GetCurrentQuote;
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
        response: { 200: currentQuoteResponse },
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
}
