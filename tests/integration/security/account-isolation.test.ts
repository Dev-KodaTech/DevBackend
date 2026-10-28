import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

type Investor = { id: string; token: string };
type StatementBody = { entries: { id: string; type: string; amount: string }[] };
type PositionsBody = { investments: { id: string; btcAmount: string }[] };

/** SC-004, FR-008: cada rota autenticada só lê ou altera dados da conta do token. */
describe('isolamento entre contas', () => {
  let testApp: TestApp;
  let ana: Investor;
  let bruno: Investor;

  const call = (method: 'GET' | 'POST', url: string, investor: Investor, payload?: unknown) =>
    testApp.app.inject({
      method,
      url,
      headers: { authorization: `Bearer ${investor.token}` },
      ...(payload === undefined ? {} : { payload: payload as Record<string, unknown> }),
    });

  const createInvestor = async (email: string): Promise<Investor> => {
    const account = await insertAccount(testApp.prisma, { email });
    return { id: account.id, token: testApp.app.jwt.sign({ sub: account.id }) };
  };

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.notifications.clear();
    testApp.quotes.reset();
    testApp.quotes.quote = { buyPriceCents: 50000000n, sellPriceCents: 50000000n };
    ana = await createInvestor('ana@example.com');
    bruno = await createInvestor('bruno@example.com');

    expect((await call('POST', '/v1/deposits', ana, { amount: '1000.00' })).statusCode).toBe(201);
    expect((await call('POST', '/v1/purchases', ana, { amount: '400.00' })).statusCode).toBe(201);
    expect((await call('POST', '/v1/redemptions', ana, { amount: '100.00' })).statusCode).toBe(201);

    expect((await call('POST', '/v1/deposits', bruno, { amount: '50.00' })).statusCode).toBe(201);
    expect((await call('POST', '/v1/purchases', bruno, { amount: '20.00' })).statusCode).toBe(201);
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('GET /v1/balance devolve só o saldo da conta do token', async () => {
    expect((await call('GET', '/v1/balance', ana)).json()).toEqual({ balance: '700.00' });
    expect((await call('GET', '/v1/balance', bruno)).json()).toEqual({ balance: '30.00' });
  });

  it('GET /v1/statement devolve só lançamentos da conta do token', async () => {
    const anaEntries = (await call('GET', '/v1/statement', ana)).json<StatementBody>().entries;
    const brunoEntries = (await call('GET', '/v1/statement', bruno)).json<StatementBody>().entries;

    const anaIds = await testApp.prisma.ledgerEntry.findMany({
      where: { accountId: ana.id },
      select: { id: true },
    });
    const brunoIds = await testApp.prisma.ledgerEntry.findMany({
      where: { accountId: bruno.id },
      select: { id: true },
    });
    expect(anaEntries.map(({ id }) => id).sort()).toEqual(anaIds.map(({ id }) => id).sort());
    expect(brunoEntries.map(({ id }) => id).sort()).toEqual(brunoIds.map(({ id }) => id).sort());
    expect(brunoEntries.map(({ type, amount }) => [type, amount])).toEqual([
      ['DEPOSIT', '50.00'],
      ['PURCHASE', '20.00'],
    ]);
  });

  it('GET /v1/investments devolve só investimentos ativos da conta do token', async () => {
    const anaPositions = (await call('GET', '/v1/investments', ana)).json<PositionsBody>();
    const brunoPositions = (await call('GET', '/v1/investments', bruno)).json<PositionsBody>();

    const activeOf = async (accountId: string) =>
      (
        await testApp.prisma.investment.findMany({
          where: { accountId, status: 'ACTIVE' },
          select: { id: true },
        })
      )
        .map(({ id }) => id)
        .sort();
    expect(anaPositions.investments.map(({ id }) => id).sort()).toEqual(await activeOf(ana.id));
    expect(brunoPositions.investments.map(({ id }) => id).sort()).toEqual(await activeOf(bruno.id));
    expect(brunoPositions.investments).toEqual([
      expect.objectContaining({ btcAmount: '0.00004000' }),
    ]);
  });

  it('operações de escrita só alteram a conta do token', async () => {
    const snapshotOf = async (accountId: string) => ({
      account: await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } }),
      investments: await testApp.prisma.investment.findMany({
        where: { accountId },
        orderBy: { id: 'asc' },
      }),
      entries: await testApp.prisma.ledgerEntry.count({ where: { accountId } }),
    });
    const brunoBefore = await snapshotOf(bruno.id);

    expect((await call('POST', '/v1/deposits', ana, { amount: '10.00' })).statusCode).toBe(201);
    expect((await call('POST', '/v1/purchases', ana, { amount: '10.00' })).statusCode).toBe(201);
    expect((await call('POST', '/v1/redemptions', ana, { amount: '50.00' })).statusCode).toBe(201);

    expect(await snapshotOf(bruno.id)).toEqual(brunoBefore);
  });

  it('o resgate de uma conta não alcança investimentos de outra', async () => {
    // Bruno tem R$ 20,00 investidos; pedir R$ 300,00 excede o dele, ainda que Ana tenha mais.
    const response = await call('POST', '/v1/redemptions', bruno, { amount: '300.00' });

    expect(response.statusCode).toBe(422);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/redemption-exceeds-available',
    });
  });

  it('os jobs de e-mail vão para o endereço da conta que operou', () => {
    const recipients = testApp.notifications.jobs.map(({ data }) => [data.accountId, data.email]);

    expect(recipients).toEqual([
      [ana.id, 'ana@example.com'],
      [ana.id, 'ana@example.com'],
      [ana.id, 'ana@example.com'],
      [bruno.id, 'bruno@example.com'],
      [bruno.id, 'bruno@example.com'],
    ]);
  });
});
