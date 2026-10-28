import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import { problemResponses } from '../../../../shared/interface/http/schemas/problem-responses.js';
import type { GetDailyVolume } from '../../application/get-daily-volume.js';
import type { ListPositions } from '../../application/list-positions.js';
import type { PurchaseBitcoin } from '../../application/purchase-bitcoin.js';
import type { RedeemBitcoin } from '../../application/redeem-bitcoin.js';
import {
  dailyVolumeResponse,
  positionsResponse,
  purchaseBody,
  purchaseResponse,
  redemptionBody,
  redemptionResponse,
} from './investment-schemas.js';

export type InvestmentRoutesDependencies = {
  purchaseBitcoin: PurchaseBitcoin;
  listPositions: ListPositions;
  redeemBitcoin: RedeemBitcoin;
  getDailyVolume: GetDailyVolume;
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
        response: { 201: purchaseResponse, ...problemResponses(400, 401, 422, 503) },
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

  routes.post(
    '/v1/redemptions',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['investments'],
        summary: 'Resgate em reais com liquidação FIFO pela cotação de compra',
        security: [{ bearerAuth: [] }],
        body: redemptionBody,
        response: { 201: redemptionResponse, ...problemResponses(400, 401, 422, 503) },
      },
    },
    async (request, reply) => {
      const result = await deps.redeemBitcoin.execute({
        accountId: request.accountId,
        amount: request.body.amount,
        requestId: request.id,
      });
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const redemption = result.value;
      return reply.code(201).send({
        redemptionId: redemption.redemptionId,
        amountRedeemed: redemption.amountRedeemed.toDecimalString(),
        btcSold: redemption.btcSold.toDecimalString(),
        price: redemption.price.toDecimalString(),
        occurredAt: redemption.occurredAt.toISOString(),
        balance: redemption.balance.toDecimalString(),
        closedInvestmentIds: [...redemption.closedInvestmentIds],
        reinvestment:
          redemption.reinvestment === null
            ? null
            : {
                investmentId: redemption.reinvestment.investmentId,
                btcAmount: redemption.reinvestment.btcAmount.toDecimalString(),
                amountInvested: redemption.reinvestment.amountInvested.toDecimalString(),
                price: redemption.reinvestment.price.toDecimalString(),
                purchasedAt: redemption.reinvestment.purchasedAt.toISOString(),
              },
      });
    },
  );

  routes.get(
    '/v1/investments',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['investments'],
        summary: 'Posição dos investimentos ativos pela cotação de compra atual',
        security: [{ bearerAuth: [] }],
        response: { 200: positionsResponse, ...problemResponses(401, 503) },
      },
    },
    async (request, reply) => {
      const result = await deps.listPositions.execute({ accountId: request.accountId });
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { investments, quote } = result.value;
      return reply.send({
        investments: investments.map((position) => ({
          id: position.id,
          purchasedAt: position.purchasedAt.toISOString(),
          amountInvested: position.amountInvested.toDecimalString(),
          btcAmount: position.btcAmount.toDecimalString(),
          purchasePrice: position.purchasePrice.toDecimalString(),
          priceVariationPercent: position.priceVariationPercent,
          currentGrossValue: position.currentGrossValue.toDecimalString(),
        })),
        quote: {
          buyPrice: quote.buyPrice.toDecimalString(),
          quotedAt: quote.quotedAt.toISOString(),
        },
      });
    },
  );

  routes.get(
    '/v1/volume/daily',
    {
      onRequest: app.authenticate,
      schema: {
        tags: ['investments'],
        summary: 'Volume de bitcoin comprado e vendido hoje por todos os clientes',
        security: [{ bearerAuth: [] }],
        response: { 200: dailyVolumeResponse, ...problemResponses(401) },
      },
    },
    async (request, reply) => {
      const result = await deps.getDailyVolume.execute();
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { date, btcBought, btcSold } = result.value;
      return reply.send({
        date: date.toString(),
        btcBought: btcBought.toDecimalString(),
        btcSold: btcSold.toDecimalString(),
      });
    },
  );
}
