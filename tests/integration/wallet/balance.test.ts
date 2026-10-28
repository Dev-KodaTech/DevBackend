import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

describe('GET /v1/balance', () => {
  let testApp: TestApp;
  let accessToken: string;

  const getBalance = (token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: '/v1/balance',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  const deposit = (amount: string, token: string = accessToken) =>
    testApp.app.inject({
      method: 'POST',
      url: '/v1/deposits',
      headers: { authorization: `Bearer ${token}` },
      payload: { amount },
    });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    const account = await insertAccount(testApp.prisma);
    accessToken = testApp.app.jwt.sign({ sub: account.id });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: conta nova → 200 {"balance":"0.00"}', async () => {
    const response = await getBalance();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ balance: '0.00' });
  });

  it('depósitos de "100.00" e "200.00" → "300.00"', async () => {
    expect((await deposit('100.00')).statusCode).toBe(201);
    expect((await deposit('200.00')).statusCode).toBe(201);

    const response = await getBalance();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ balance: '300.00' });
  });

  it('o saldo de outra conta não interfere', async () => {
    const other = await insertAccount(testApp.prisma, { balanceCents: 99999n });
    const otherToken = testApp.app.jwt.sign({ sub: other.id });
    expect((await deposit('50.00', otherToken)).statusCode).toBe(201);
    expect((await deposit('12.34')).statusCode).toBe(201);

    expect((await getBalance()).json()).toEqual({ balance: '12.34' });
    expect((await getBalance(otherToken)).json()).toEqual({ balance: '1049.99' });
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getBalance(null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
