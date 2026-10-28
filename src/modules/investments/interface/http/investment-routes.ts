import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import type { PurchaseBitcoin } from '../../application/purchase-bitcoin.js';
import { purchaseBody, purchaseResponse } from './investment-schemas.js';

export type InvestmentRoutesDependencies = {
  purchaseBitcoin: PurchaseBitcoin;
};

export function registerInvestmentRoutes(
  app: FastifyInstance,
  deps: InvestmentRoutesDependencies,
): void {
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/v1/purchases',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['investments'],
        summary: 'Compra de bitcoin pela cotação de venda',
        security: [{ bearerAuth: [] }],
        body: purchaseBody,
        response: { 201: purchaseResponse },
      },
    },
    async (request, reply) => {
      const result = await deps.purchaseBitcoin.execute({
        accountId: request.accountId,
        amount: request.body.amount,
        requestId: request.id,
      });
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { investmentId, amountInvested, btcAmount, price, purchasedAt, balance } = result.value;
      return reply.code(201).send({
        investmentId,
        amountInvested: amountInvested.toDecimalString(),
        btcAmount: btcAmount.toDecimalString(),
        price: price.toDecimalString(),
        purchasedAt: purchasedAt.toISOString(),
        balance: balance.toDecimalString(),
      });
    },
  );
}
