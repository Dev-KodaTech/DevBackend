import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertInvestment } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

describe('POST /v1/redemptions sob concorrência', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const post = (url: string, amount: string) =>
    testApp.app.inject({
      method: 'POST',
      url,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { amount },
    });
  const redeem = (amount: string) => post('/v1/redemptions', amount);
  const purchase = (amount: string) => post('/v1/purchases', amount);

  const balanceInDatabase = async () =>
    (await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } })).balanceCents;

  const activeSats = async () =>
    (
      await testApp.prisma.investment.aggregate({
        where: { accountId, status: 'ACTIVE' },
        _sum: { sats: true },
      })
    )._sum.sats ?? 0n;

  const countStatuses = (statuses: number[]) => ({
    created: statuses.filter((status) => status === 201).length,
    rejected: statuses.filter((status) => status === 422).length,
  });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.notifications.clear();
    testApp.quotes.reset();
    testApp.quotes.quote = { buyPriceCents: 50000000n, sellPriceCents: 50000000n };

    const account = await insertAccount(testApp.prisma, { balanceCents: 10000n });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
    // 0,001 BTC (R$ 500,00 à cotação atual). Posição FIFO 0: a sequence nunca a devolve.
    await insertInvestment(testApp.prisma, {
      accountId,
      fifoSequence: 0n,
      purchasedAt: new Date('2026-10-20T10:00:00.000Z'),
      investedCents: 40000n,
      purchasePriceCents: 40000000n,
      sats: 100000n,
    });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('dois resgates simultâneos cuja soma excede o disponível → um 201 e um 422', async () => {
    const responses = await Promise.all([redeem('300.00'), redeem('300.00')]);

    expect(countStatuses(responses.map((response) => response.statusCode))).toEqual({
      created: 1,
      rejected: 1,
    });
    expect(await balanceInDatabase()).toBe(40000n);
    expect(await activeSats()).toBe(40000n);
    expect(
      await testApp.prisma.ledgerEntry.count({ where: { accountId, type: 'REDEMPTION' } }),
    ).toBe(1);
    expect(testApp.notifications.jobs).toHaveLength(1);
  });

  it('5 resgates simultâneos de "150.00" com R$ 500,00 disponíveis → exatamente 3 aceitos', async () => {
    const responses = await Promise.all(Array.from({ length: 5 }, () => redeem('150.00')));

    expect(countStatuses(responses.map((response) => response.statusCode))).toEqual({
      created: 3,
      rejected: 2,
    });
    expect(await balanceInDatabase()).toBe(10000n + 3n * 15000n);
    expect(await activeSats()).toBe(100000n - 3n * 30000n);
    expect(await testApp.prisma.investment.count({ where: { accountId, status: 'ACTIVE' } })).toBe(
      1,
    );
  });

  it('resgate e compra simultâneos → ambos consistentes, saldo nunca negativo, nenhum BTC vendido em duplicidade', async () => {
    const [redemption, purchased] = await Promise.all([redeem('200.00'), purchase('100.00')]);

    expect(redemption.statusCode).toBe(201);
    expect(purchased.statusCode).toBe(201);
    // 100.00 − 100.00 (compra) + 200.00 (resgate)
    expect(await balanceInDatabase()).toBe(20000n);
    // comprado (100000 + 20000) − vendido (40000)
    expect(await activeSats()).toBe(80000n);

    const ledger = await testApp.prisma.ledgerEntry.findMany({ where: { accountId } });
    const sold = ledger
      .filter((entry) => entry.type === 'REDEMPTION')
      .reduce((sum, entry) => sum + (entry.sats ?? 0n), 0n);
    expect(sold).toBe(40000n);
  });
});
