import type { WalletGateway } from '../../application/ports';
import { toDecimalString } from '../../domain/money';
import type { HttpClient } from '../http/http-client';
import { balanceResponse, depositResponse } from '../schemas';
import { asFinancialOutcome } from './outcome-unknown';

export const createWalletGateway = (http: HttpClient): WalletGateway => ({
  getBalance: () =>
    http.request({
      method: 'GET',
      path: '/balance',
      schema: balanceResponse,
      expectedStatus: 200,
      auth: true,
    }),

  deposit: async ({ amount }) =>
    asFinancialOutcome(
      await http.request({
        method: 'POST',
        path: '/deposits',
        body: { amount: toDecimalString(amount) },
        schema: depositResponse,
        expectedStatus: 201,
        auth: true,
      }),
    ),
});
