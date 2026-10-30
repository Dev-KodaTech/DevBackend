import type { InvestmentGateway } from '../../application/ports';
import { toDecimalString } from '../../domain/money';
import type { HttpClient } from '../http/http-client';
import {
  dailyVolumeResponse,
  positionsResponse,
  purchaseResponse,
  redemptionResponse,
} from '../schemas';
import { asFinancialOutcome } from './outcome-unknown';

export const createInvestmentGateway = (http: HttpClient): InvestmentGateway => ({
  purchase: async ({ amount }) =>
    asFinancialOutcome(
      await http.request({
        method: 'POST',
        path: '/purchases',
        body: { amount: toDecimalString(amount) },
        schema: purchaseResponse,
        expectedStatus: 201,
        auth: true,
      }),
    ),

  redeem: async ({ amount }) =>
    asFinancialOutcome(
      await http.request({
        method: 'POST',
        path: '/redemptions',
        body: { amount: toDecimalString(amount) },
        schema: redemptionResponse,
        expectedStatus: 201,
        auth: true,
      }),
    ),

  listPositions: () =>
    http.request({
      method: 'GET',
      path: '/investments',
      schema: positionsResponse,
      expectedStatus: 200,
      auth: true,
    }),

  getDailyVolume: () =>
    http.request({
      method: 'GET',
      path: '/volume/daily',
      schema: dailyVolumeResponse,
      expectedStatus: 200,
      auth: true,
    }),
});
