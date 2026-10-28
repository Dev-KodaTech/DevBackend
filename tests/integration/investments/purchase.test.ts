import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('POST /v1/purchases', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const post = (url: string, payload: unknown, token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'POST',
      url,
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
      payload: payload as Record<string, unknown>,
    });
  const purchase = (payload: unknown, token?: string | null) =>
    post('/v1/purchases', payload, token);

  const createAccount = async (balanceCents: bigint) => {
    const account = await insertAccount(testApp.prisma, {
      name: 'Ana Souza',
      email: 'ana@example.com',
      balanceCents,
    });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  };

  const balanceInDatabase = async () =>
    (await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } })).balanceCents;

  const expectNoEffect = async (balanceCents: bigint) => {
    expect(await balanceInDatabase()).toBe(balanceCents);
    expect(await testApp.prisma.investment.count()).toBe(0);
    expect(await testApp.prisma.ledgerEntry.count()).toBe(0);
    expect(testApp.notifications.jobs).toHaveLength(0);
  };

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(() => {
    testApp.notifications.clear();
    testApp.quotes.reset();
    testApp.quotes.quote = { buyPriceCents: 49900000n, sellPriceCents: 50000000n };
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: saldo 1000.00, venda 500000.00, compra "500.00" → 201 com 0.00100000 BTC e saldo 500.00', async () => {
    await createAccount(100000n);

    const response = await purchase({ amount: '500.00' });

    expect(response.statusCode).toBe(201);
    const body = response.json<{ investmentId: string; purchasedAt: string }>();
    expect(body).toEqual({
      investmentId: expect.stringMatching(UUID_PATTERN) as unknown,
      amountInvested: '500.00',
      btcAmount: '0.00100000',
      price: '500000.00',
      purchasedAt: expect.stringMatching(ISO_PATTERN) as unknown,
      balance: '500.00',
    });
    expect(await balanceInDatabase()).toBe(50000n);

    const investments = await testApp.prisma.investment.findMany({ where: { accountId } });
    expect(investments).toHaveLength(1);
    expect(investments[0]).toMatchObject({
      id: body.investmentId,
      status: 'ACTIVE',
      origin: 'PURCHASE',
      investedCents: 50000n,
      purchasePriceCents: 50000000n,
      sats: 100000n,
      purchasedAt: new Date(body.purchasedAt),
      sourceInvestmentId: null,
      closedAt: null,
    });

    const entries = await testApp.prisma.ledgerEntry.findMany({ where: { accountId } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      type: 'PURCHASE',
      amountCents: 50000n,
      sats: 100000n,
      priceCents: 50000000n,
      investmentId: body.investmentId,
      occurredAt: new Date(body.purchasedAt),
    });

    expect(testApp.notifications.jobs).toHaveLength(1);
    expect(testApp.notifications.jobs[0]).toMatchObject({
      name: 'purchase-confirmation',
      data: {
        operationId: entries[0]?.operationId,
        accountId,
        email: 'ana@example.com',
        name: 'Ana Souza',
        amountInvested: '500.00',
        btcAmount: '0.00100000',
        price: '500000.00',
        occurredAt: body.purchasedAt,
        requestId: response.headers['x-request-id'],
      },
    });
  });

  it('cenário 2: saldo 100.00, compra "100.01" → 422 insufficient-balance sem efeito', async () => {
    await createAccount(10000n);

    const response = await purchase({ amount: '100.01' });

    expect(response.statusCode).toBe(422);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/insufficient-balance',
      status: 422,
    });
    await expectNoEffect(10000n);
  });

  it.each([
    ['"0"', { amount: '0' }],
    ['"-5"', { amount: '-5' }],
    ['"abc"', { amount: 'abc' }],
    ['"10.005"', { amount: '10.005' }],
    ['100 numérico', { amount: 100 }],
    ['amount ausente', {}],
  ])('cenário 3: amount %s → 400 invalid-amount sem efeito', async (_case, payload) => {
    await createAccount(100000n);

    const response = await purchase(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/invalid-amount',
      status: 400,
    });
    await expectNoEffect(100000n);
  });

  it('cenário 4: fonte falhando e sem cache → 503 quote-unavailable sem efeito', async () => {
    await createAccount(100000n);
    testApp.quotes.shouldFail = true;

    const response = await purchase({ amount: '500.00' });

    expect(response.statusCode).toBe(503);
    expect(response.headers['retry-after']).toBe('10');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/quote-unavailable',
    });
    await expectNoEffect(100000n);
  });

  it('compra de menos de 1 satoshi → 400 invalid-amount sem efeito', async () => {
    await createAccount(100000n);
    testApp.quotes.quote = { buyPriceCents: 199900000n, sellPriceCents: 200000000n };

    const response = await purchase({ amount: '0.01' });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/invalid-amount',
    });
    await expectNoEffect(100000n);
  });

  it('US3 cenário 2: depósitos de 300.00 e compra de 120.00 → saldo 180.00', async () => {
    await createAccount(0n);

    expect((await post('/v1/deposits', { amount: '200.00' })).statusCode).toBe(201);
    expect((await post('/v1/deposits', { amount: '100.00' })).statusCode).toBe(201);
    expect((await purchase({ amount: '120.00' })).statusCode).toBe(201);

    const balance = await testApp.app.inject({
      method: 'GET',
      url: '/v1/balance',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(balance.json()).toEqual({ balance: '180.00' });
  });

  it('sem token → 401 unauthenticated', async () => {
    await createAccount(100000n);

    const response = await purchase({ amount: '500.00' }, null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
    await expectNoEffect(100000n);
  });
});
