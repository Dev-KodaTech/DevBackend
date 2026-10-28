import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertInvestment } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

type RedemptionBody = {
  redemptionId: string;
  amountRedeemed: string;
  btcSold: string;
  price: string;
  occurredAt: string;
  balance: string;
  closedInvestmentIds: string[];
  reinvestment: {
    investmentId: string;
    btcAmount: string;
    amountInvested: string;
    price: string;
    purchasedAt: string;
  } | null;
};

describe('POST /v1/redemptions', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const redeem = (payload: unknown, token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'POST',
      url: '/v1/redemptions',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
      payload: payload as Record<string, unknown>,
    });

  const balanceInDatabase = async () =>
    (await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } })).balanceCents;

  /** Compra atual a R$ 500.000,00: A (60000 sats) vale R$ 300,00 e B (80000 sats) R$ 400,00. */
  const insertAAndB = async () => {
    const a = await insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 1n,
      purchasedAt: new Date('2026-10-01T10:00:00.000Z'),
      investedCents: 24000n,
      purchasePriceCents: 40000000n,
      sats: 60000n,
    });
    const b = await insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 2n,
      purchasedAt: new Date('2026-10-10T10:00:00.000Z'),
      investedCents: 36000n,
      purchasePriceCents: 45000000n,
      sats: 80000n,
    });
    return { a, b };
  };

  const expectNoEffect = async (balanceCents: bigint, activeIds: string[]) => {
    expect(await balanceInDatabase()).toBe(balanceCents);
    const active = await testApp.prisma.investment.findMany({
      where: { accountId, status: 'ACTIVE' },
      orderBy: { fifoSequence: 'asc' },
    });
    expect(active.map((investment) => investment.id)).toEqual(activeIds);
    expect(await testApp.prisma.investment.count({ where: { accountId } })).toBe(activeIds.length);
    expect(await testApp.prisma.ledgerEntry.count({ where: { accountId } })).toBe(0);
    expect(testApp.notifications.jobs).toHaveLength(0);
  };

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.notifications.clear();
    testApp.quotes.reset();
    testApp.quotes.quote = { buyPriceCents: 50000000n, sellPriceCents: 50100000n };
    const account = await insertAccount(testApp.prisma, {
      name: 'Ana Souza',
      email: 'ana@example.com',
      balanceCents: 100000n,
    });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: resgate de R$ 300,00 → A liquidado inteiro, B intacto, saldo +300.00', async () => {
    const { a, b } = await insertAAndB();

    const response = await redeem({ amount: '300.00' });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      redemptionId: expect.stringMatching(UUID_PATTERN) as unknown,
      amountRedeemed: '300.00',
      btcSold: '0.00060000',
      price: '500000.00',
      occurredAt: expect.stringMatching(ISO_PATTERN) as unknown,
      balance: '1300.00',
      closedInvestmentIds: [a.id],
      reinvestment: null,
    });
    expect(await balanceInDatabase()).toBe(130000n);

    const investments = await testApp.prisma.investment.findMany({ where: { accountId } });
    expect(investments).toHaveLength(2);
    expect(investments.find((investment) => investment.id === a.id)).toMatchObject({
      status: 'CLOSED',
    });
    expect(investments.find((investment) => investment.id === b.id)).toMatchObject({
      status: 'ACTIVE',
      sats: 80000n,
      closedAt: null,
    });
  });

  it('cenário 2: resgate de R$ 500,00 → A e B encerrados, residual de B reinvestido; extrato com transações distintas', async () => {
    const { a, b } = await insertAAndB();

    const response = await redeem({ amount: '500.00' });

    expect(response.statusCode).toBe(201);
    const body = response.json<RedemptionBody>();
    expect(body).toMatchObject({
      amountRedeemed: '500.00',
      btcSold: '0.00100000',
      balance: '1500.00',
      closedInvestmentIds: [a.id, b.id],
      reinvestment: {
        investmentId: expect.stringMatching(UUID_PATTERN) as unknown,
        btcAmount: '0.00040000',
        amountInvested: '180.00',
        price: '450000.00',
        purchasedAt: '2026-10-10T10:00:00.000Z',
      },
    });
    expect(await balanceInDatabase()).toBe(150000n);

    const entries = await testApp.prisma.ledgerEntry.findMany({
      where: { accountId },
      orderBy: [{ occurredAt: 'asc' }, { id: 'asc' }],
    });
    expect(entries).toHaveLength(2);
    expect(entries[0]).toMatchObject({
      type: 'REDEMPTION',
      operationId: body.redemptionId,
      amountCents: 50000n,
      sats: 100000n,
      priceCents: 50000000n,
      investmentId: null,
      occurredAt: new Date(body.occurredAt),
    });
    expect(entries[1]).toMatchObject({
      type: 'REINVESTMENT',
      operationId: body.redemptionId,
      amountCents: 18000n,
      sats: 40000n,
      priceCents: 45000000n,
      investmentId: body.reinvestment?.investmentId,
      occurredAt: new Date(body.occurredAt),
    });
    expect(entries[0]?.id).not.toBe(entries[1]?.id);
  });

  it('cenário 3: B 0,001 BTC a R$ 400.000,00, resgate R$ 200,00 → reinvestimento herda data e posição FIFO de B', async () => {
    const b = await insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 7n,
      purchasedAt: new Date('2026-10-20T10:00:00.000Z'),
      investedCents: 40000n,
      purchasePriceCents: 40000000n,
      sats: 100000n,
    });
    const later = await insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 8n,
      purchasedAt: new Date('2026-10-21T10:00:00.000Z'),
      investedCents: 50000n,
      purchasePriceCents: 50000000n,
      sats: 100000n,
    });

    const response = await redeem({ amount: '200.00' });

    expect(response.statusCode).toBe(201);
    const body = response.json<RedemptionBody>();
    expect(body).toEqual({
      redemptionId: expect.stringMatching(UUID_PATTERN) as unknown,
      amountRedeemed: '200.00',
      btcSold: '0.00040000',
      price: '500000.00',
      occurredAt: expect.stringMatching(ISO_PATTERN) as unknown,
      balance: '1200.00',
      closedInvestmentIds: [b.id],
      reinvestment: {
        investmentId: expect.stringMatching(UUID_PATTERN) as unknown,
        btcAmount: '0.00060000',
        amountInvested: '240.00',
        price: '400000.00',
        purchasedAt: '2026-10-20T10:00:00.000Z',
      },
    });

    const closed = await testApp.prisma.investment.findUniqueOrThrow({ where: { id: b.id } });
    expect(closed).toMatchObject({ status: 'CLOSED', closedAt: new Date(body.occurredAt) });

    const reinvestment = await testApp.prisma.investment.findUniqueOrThrow({
      where: { id: body.reinvestment?.investmentId ?? '' },
    });
    expect(reinvestment).toMatchObject({
      status: 'ACTIVE',
      origin: 'REINVESTMENT',
      sourceInvestmentId: b.id,
      purchasedAt: b.purchasedAt,
      fifoSequence: 7n,
      sats: 60000n,
      investedCents: 24000n,
      purchasePriceCents: 40000000n,
      closedAt: null,
    });

    const positions = await testApp.app.inject({
      method: 'GET',
      url: '/v1/investments',
      headers: { authorization: `Bearer ${accessToken}` },
    });
    expect(
      positions.json<{ investments: { id: string }[] }>().investments.map((item) => item.id),
    ).toEqual([reinvestment.id, later.id]);
  });

  it('cenário 4: valor total R$ 700,00 e resgate de "700.01" → 422 redemption-exceeds-available, nada alterado', async () => {
    const { a, b } = await insertAAndB();

    const response = await redeem({ amount: '700.01' });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/redemption-exceeds-available',
      status: 422,
      instance: '/v1/redemptions',
    });
    await expectNoEffect(100000n, [a.id, b.id]);
  });

  it('resgate de todo o disponível ("700.00") → tudo encerrado, sem reinvestimento', async () => {
    await insertAAndB();

    const response = await redeem({ amount: '700.00' });

    expect(response.statusCode).toBe(201);
    expect(response.json<RedemptionBody>()).toMatchObject({
      btcSold: '0.00140000',
      reinvestment: null,
    });
    expect(await testApp.prisma.investment.count({ where: { accountId, status: 'ACTIVE' } })).toBe(
      0,
    );
  });

  it('cenário 5: enfileira redemption-confirmation com btcSold e amountRedeemed', async () => {
    await insertAAndB();

    const body = (await redeem({ amount: '200.00' })).json<RedemptionBody>();

    expect(testApp.notifications.jobs).toEqual([
      {
        name: 'redemption-confirmation',
        data: {
          operationId: body.redemptionId,
          accountId,
          email: 'ana@example.com',
          name: 'Ana Souza',
          amountRedeemed: '200.00',
          btcSold: '0.00040000',
          occurredAt: body.occurredAt,
          requestId: expect.any(String) as unknown,
        },
      },
    ]);
  });

  it('resgate sem investimentos → 422 redemption-exceeds-available', async () => {
    const response = await redeem({ amount: '0.01' });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/redemption-exceeds-available',
    });
    await expectNoEffect(100000n, []);
  });

  it.each(['10.005', '0', '-5', 'abc'])(
    'amount %j → 400 invalid-amount, sem efeito',
    async (amount) => {
      const { a, b } = await insertAAndB();

      const response = await redeem({ amount });

      expect(response.statusCode).toBe(400);
      expect(response.json()).toMatchObject({
        type: 'https://bitcoin-invest.example/problems/invalid-amount',
      });
      await expectNoEffect(100000n, [a.id, b.id]);
    },
  );

  it('fonte de cotação falhando e sem cache → 503 quote-unavailable, sem efeito', async () => {
    const { a, b } = await insertAAndB();
    testApp.quotes.shouldFail = true;

    const response = await redeem({ amount: '200.00' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/quote-unavailable',
    });
    await expectNoEffect(100000n, [a.id, b.id]);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await redeem({ amount: '200.00' }, null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
