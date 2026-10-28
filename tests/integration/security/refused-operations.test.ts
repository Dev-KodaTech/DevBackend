import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertInvestment, insertLedgerEntry } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const PROBLEMS = 'https://bitcoin-invest.example/problems';

type Refusal = {
  description: string;
  url: '/v1/deposits' | '/v1/purchases' | '/v1/redemptions';
  amount: string;
  status: number;
  problem: string;
  quoteUnavailable?: boolean;
};

/** SC-005, FR-040: operações recusadas não deixam efeito parcial nem enfileiram e-mail. */
const REFUSALS: Refusal[] = [
  {
    description: 'compra acima do saldo',
    url: '/v1/purchases',
    amount: '500.01',
    status: 422,
    problem: 'insufficient-balance',
  },
  {
    description: 'resgate acima do disponível',
    url: '/v1/redemptions',
    amount: '300.01',
    status: 422,
    problem: 'redemption-exceeds-available',
  },
  {
    description: 'depósito com valor inválido',
    url: '/v1/deposits',
    amount: '10.005',
    status: 400,
    problem: 'invalid-amount',
  },
  {
    description: 'depósito zero',
    url: '/v1/deposits',
    amount: '0.00',
    status: 400,
    problem: 'invalid-amount',
  },
  {
    description: 'compra com valor negativo',
    url: '/v1/purchases',
    amount: '-1.00',
    status: 400,
    problem: 'invalid-amount',
  },
  {
    description: 'compra de menos de 1 satoshi',
    url: '/v1/purchases',
    amount: '0.01',
    status: 400,
    problem: 'invalid-amount',
  },
  {
    description: 'resgate com valor inválido',
    url: '/v1/redemptions',
    amount: '1e3',
    status: 400,
    problem: 'invalid-amount',
  },
  {
    description: 'compra com cotação indisponível',
    url: '/v1/purchases',
    amount: '100.00',
    status: 503,
    problem: 'quote-unavailable',
    quoteUnavailable: true,
  },
  {
    description: 'resgate com cotação indisponível',
    url: '/v1/redemptions',
    amount: '100.00',
    status: 503,
    problem: 'quote-unavailable',
    quoteUnavailable: true,
  },
];

describe('operações recusadas', () => {
  let testApp: TestApp;
  let accessToken: string;

  const snapshot = async () => ({
    accounts: await testApp.prisma.account.findMany({ orderBy: { id: 'asc' } }),
    investments: await testApp.prisma.investment.findMany({ orderBy: { id: 'asc' } }),
    ledgerEntries: await testApp.prisma.ledgerEntry.findMany({ orderBy: { id: 'asc' } }),
  });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.notifications.clear();
    testApp.quotes.reset();
    // 1 sat custa R$ 0,02: compra de R$ 0,01 dá 0 sat. Investimento de 15000 sats vale R$ 300,00.
    testApp.quotes.quote = { buyPriceCents: 200000000n, sellPriceCents: 200000000n };

    const account = await insertAccount(testApp.prisma, {
      email: 'ana@example.com',
      balanceCents: 50000n,
    });
    accessToken = testApp.app.jwt.sign({ sub: account.id });
    // A posição sai da sequence, como em produção, para não colidir com a próxima compra.
    const [sequence] = await testApp.prisma.$queryRaw<{ value: bigint }[]>`
      SELECT nextval('investment_fifo_seq') AS value`;
    if (sequence === undefined) throw new Error('investment_fifo_seq sem valor');
    const investment = await insertInvestment(testApp.prisma, {
      accountId: account.id,
      fifoSequence: sequence.value,
      purchasedAt: new Date('2026-10-01T10:00:00.000Z'),
      investedCents: 24000n,
      purchasePriceCents: 160000000n,
      sats: 15000n,
    });
    await insertLedgerEntry(testApp.prisma, {
      accountId: account.id,
      type: 'DEPOSIT',
      amountCents: 74000n,
      occurredAt: new Date('2026-10-01T09:00:00.000Z'),
    });
    await insertLedgerEntry(testApp.prisma, {
      accountId: account.id,
      type: 'PURCHASE',
      amountCents: 24000n,
      sats: 15000n,
      priceCents: 160000000n,
      investmentId: investment.id,
      occurredAt: new Date('2026-10-01T10:00:00.000Z'),
    });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it.each(REFUSALS)(
    '$description → $status $problem sem alterar contas, investimentos nem extrato',
    async ({ url, amount, status, problem, quoteUnavailable }) => {
      if (quoteUnavailable) {
        testApp.quotes.shouldFail = true;
        await testApp.redis.del('quote:current');
      }
      const before = await snapshot();

      const response = await testApp.app.inject({
        method: 'POST',
        url,
        headers: { authorization: `Bearer ${accessToken}` },
        payload: { amount },
      });

      expect(response.statusCode).toBe(status);
      expect(response.json()).toMatchObject({ type: `${PROBLEMS}/${problem}` });
      expect(await snapshot()).toEqual(before);
      expect(testApp.notifications.jobs).toHaveLength(0);
    },
  );

  it('o controle: uma operação aceita altera o estado e enfileira o e-mail', async () => {
    const before = await snapshot();

    const response = await testApp.app.inject({
      method: 'POST',
      url: '/v1/purchases',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { amount: '500.00' },
    });

    expect(response.statusCode).toBe(201);
    expect(await snapshot()).not.toEqual(before);
    expect(testApp.notifications.jobs).toHaveLength(1);
  });
});
