import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import { problemResponses } from '../../../../shared/interface/http/schemas/problem-responses.js';
import type { ListStatement } from '../../application/list-statement.js';
import { statementQuery, statementResponse } from './statement-schemas.js';

export type StatementRoutesDependencies = {
  listStatement: ListStatement;
};

export function registerStatementRoutes(
  app: FastifyInstance,
  deps: StatementRoutesDependencies,
): void {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.get(
    '/v1/statement',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['statement'],
        summary: 'Extrato de depósitos, compras, resgates e reinvestimentos',
        security: [{ bearerAuth: [] }],
        querystring: statementQuery,
        response: { 200: statementResponse, ...problemResponses(400, 401) },
      },
    },
    async (request, reply) => {
      const result = await deps.listStatement.execute({
        accountId: request.accountId,
        from: request.query.from,
        to: request.query.to,
      });
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { from, to, entries } = result.value;
      return reply.send({
        from: from.toString(),
        to: to.toString(),
        entries: entries.map((entry) => ({
          id: entry.id,
          type: entry.type,
          amount: entry.amount.toDecimalString(),
          btcAmount: entry.sats?.toDecimalString() ?? null,
          price: entry.price?.toDecimalString() ?? null,
          occurredAt: entry.occurredAt.toISOString(),
        })),
      });
    },
  );
}
