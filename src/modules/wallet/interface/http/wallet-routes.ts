import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import type { Deposit } from '../../application/deposit.js';
import { depositBody, depositResponse } from './wallet-schemas.js';

export type WalletRoutesDependencies = {
  deposit: Deposit;
};

export function registerWalletRoutes(app: FastifyInstance, deps: WalletRoutesDependencies): void {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/v1/deposits',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['wallet'],
        summary: 'Depósito em reais',
        security: [{ bearerAuth: [] }],
        body: depositBody,
        response: { 201: depositResponse },
      },
    },
    async (request, reply) => {
      const result = await deps.deposit.execute({
        accountId: request.accountId,
        amount: request.body.amount,
        requestId: request.id,
      });
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { entryId, amount, balance, occurredAt } = result.value;
      return reply.code(201).send({
        id: entryId,
        amount: amount.toDecimalString(),
        balance: balance.toDecimalString(),
        occurredAt: occurredAt.toISOString(),
      });
    },
  );
}
