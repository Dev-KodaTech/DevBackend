import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertInvestment } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

type PositionsBody = {
  investments: {
    id: string;
    purchasedAt: string;
    amountInvested: string;
    btcAmount: string;
    purchasePrice: string;
    priceVariationPercent: string;
    currentGrossValue: string;
  }[];
  quote: { buyPrice: string; quotedAt: string };
};

describe('GET /v1/investments', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const getPositions = (token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: '/v1/investments',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  /** 0,001 BTC comprado a `purchasePriceCents`. */
  const insertMilliBitcoin = (
    purchasePriceCents: bigint,
    overrides: Partial<Parameters<typeof insertInvestment>[1]> = {},
  ) =>
    insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 1n,
      purchasedAt: new Date('2026-10-20T10:00:00.000Z'),
      investedCents: purchasePriceCents / 1000n,
      purchasePriceCents,
      sats: 100000n,
      ...overrides,
    });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.quotes.reset();
    const account = await insertAccount(testApp.prisma);
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: 0,001 BTC a 500000.00, compra atual 550000.00 → "10.00" e "550.00"', async () => {
    const investment = await insertMilliBitcoin(50000000n);
    testApp.quotes.quote = { buyPriceCents: 55000000n, sellPriceCents: 55100000n };

    const response = await getPositions();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      investments: [
        {
          id: investment.id,
          purchasedAt: '2026-10-20T10:00:00.000Z',
          amountInvested: '500.00',
          btcAmount: '0.00100000',
          purchasePrice: '500000.00',
          priceVariationPercent: '10.00',
          currentGrossValue: '550.00',
        },
      ],
      quote: { buyPrice: '550000.00', quotedAt: expect.stringMatching(ISO_PATTERN) as unknown },
    });
  });

  it('cenário 2: comprado com venda 500000.00, compra atual 495000.00 → "-1.00" e "495.00"', async () => {
    await insertMilliBitcoin(50000000n);
    testApp.quotes.quote = { buyPriceCents: 49500000n, sellPriceCents: 49600000n };

    const body = (await getPositions()).json<PositionsBody>();

    expect(body.investments).toHaveLength(1);
    expect(body.investments[0]).toMatchObject({
      priceVariationPercent: '-1.00',
      currentGrossValue: '495.00',
    });
    expect(body.quote.buyPrice).toBe('495000.00');
  });

  it('cenário 3: sem investimentos → investments: []', async () => {
    const response = await getPositions();

    expect(response.statusCode).toBe(200);
    expect(response.json<PositionsBody>().investments).toEqual([]);
  });

  it('cenário 4: investimento CLOSED não aparece', async () => {
    await insertMilliBitcoin(50000000n, { status: 'CLOSED' });
    const active = await insertMilliBitcoin(40000000n, { fifoSequence: 2n });

    const body = (await getPositions()).json<PositionsBody>();

    expect(body.investments.map((position) => position.id)).toEqual([active.id]);
  });

  it('ordena por posição FIFO (mais antigo primeiro)', async () => {
    const third = await insertMilliBitcoin(45000000n, { fifoSequence: 30n });
    const first = await insertMilliBitcoin(40000000n, { fifoSequence: 10n });
    const second = await insertMilliBitcoin(42000000n, { fifoSequence: 20n });

    const body = (await getPositions()).json<PositionsBody>();

    expect(body.investments.map((position) => position.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
  });

  it('investimentos de outra conta não aparecem', async () => {
    const other = await insertAccount(testApp.prisma);
    await insertInvestment(testApp.prisma, {
      accountId: other.id,
      fifoSequence: 1n,
      purchasedAt: new Date('2026-10-20T10:00:00.000Z'),
      investedCents: 50000n,
      purchasePriceCents: 50000000n,
      sats: 100000n,
    });

    const body = (await getPositions()).json<PositionsBody>();

    expect(body.investments).toEqual([]);
  });

  it('fonte de cotação falhando e sem cache → 503 quote-unavailable', async () => {
    await insertMilliBitcoin(50000000n);
    testApp.quotes.shouldFail = true;

    const response = await getPositions();

    expect(response.statusCode).toBe(503);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/quote-unavailable',
    });
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getPositions(null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
