import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

describe('POST /v1/purchases sob concorrência', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const purchase = (amount: string) =>
    testApp.app.inject({
      method: 'POST',
      url: '/v1/purchases',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { amount },
    });

  const createAccount = async (balanceCents: bigint) => {
    const account = await insertAccount(testApp.prisma, { balanceCents });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  };

  const balanceInDatabase = async () =>
    (await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } })).balanceCents;

  const countStatuses = (statuses: number[]) => ({
    created: statuses.filter((status) => status === 201).length,
    rejected: statuses.filter((status) => status === 422).length,
  });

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

  it('cenário 5: saldo 100.00 e duas compras simultâneas de "100.00" → um 201 e um 422', async () => {
    await createAccount(10000n);

    const responses = await Promise.all([purchase('100.00'), purchase('100.00')]);

    expect(countStatuses(responses.map((response) => response.statusCode))).toEqual({
      created: 1,
      rejected: 1,
    });
    expect(await balanceInDatabase()).toBe(0n);
    expect(await testApp.prisma.investment.count({ where: { accountId } })).toBe(1);
    expect(await testApp.prisma.ledgerEntry.count({ where: { accountId } })).toBe(1);
    expect(testApp.notifications.jobs).toHaveLength(1);
  });

  it('saldo 50.00 e 10 compras simultâneas de "10.00" → exatamente 5 aceitas', async () => {
    await createAccount(5000n);

    const responses = await Promise.all(Array.from({ length: 10 }, () => purchase('10.00')));

    expect(countStatuses(responses.map((response) => response.statusCode))).toEqual({
      created: 5,
      rejected: 5,
    });
    expect(await balanceInDatabase()).toBe(0n);

    const investments = await testApp.prisma.investment.findMany({
      where: { accountId },
      orderBy: { fifoSequence: 'asc' },
    });
    expect(investments).toHaveLength(5);
    expect(new Set(investments.map((investment) => investment.fifoSequence)).size).toBe(5);
    expect(await testApp.prisma.ledgerEntry.count({ where: { accountId } })).toBe(5);
  });
});
