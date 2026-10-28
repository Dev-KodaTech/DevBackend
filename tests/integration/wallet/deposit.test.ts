import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('POST /v1/deposits', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const deposit = (payload: unknown, token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'POST',
      url: '/v1/deposits',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
      payload: payload as Record<string, unknown>,
    });

  const balanceInDatabase = async () =>
    (await testApp.prisma.account.findUniqueOrThrow({ where: { id: accountId } })).balanceCents;

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.notifications.clear();
    const account = await insertAccount(testApp.prisma, {
      name: 'Ana Souza',
      email: 'ana@example.com',
      balanceCents: 5000n,
    });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: saldo 50.00 + depósito "100.00" → 201 com saldo 150.00 e e-mail enfileirado', async () => {
    const response = await deposit({ amount: '100.00' });

    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({
      id: expect.stringMatching(UUID_PATTERN) as unknown,
      amount: '100.00',
      balance: '150.00',
      occurredAt: expect.stringMatching(ISO_PATTERN) as unknown,
    });
    expect(await balanceInDatabase()).toBe(15000n);

    expect(testApp.notifications.jobs).toHaveLength(1);
    expect(testApp.notifications.jobs[0]).toMatchObject({
      name: 'deposit-confirmation',
      data: {
        accountId,
        email: 'ana@example.com',
        name: 'Ana Souza',
        amount: '100.00',
        requestId: response.headers['x-request-id'],
      },
    });
  });

  it.each([
    ['"0"', { amount: '0' }],
    ['"0.00"', { amount: '0.00' }],
    ['"-5"', { amount: '-5' }],
    ['"abc"', { amount: 'abc' }],
    ['"10.005"', { amount: '10.005' }],
    ['"1e3"', { amount: '1e3' }],
    ['"01.00"', { amount: '01.00' }],
    ['100 numérico', { amount: 100 }],
    ['amount ausente', {}],
  ])(
    'cenário 2: amount %s → 400 invalid-amount sem alterar saldo, ledger ou fila',
    async (_case, payload) => {
      const response = await deposit(payload);

      expect(response.statusCode).toBe(400);
      expect(response.headers['content-type']).toContain('application/problem+json');
      expect(response.json()).toMatchObject({
        type: 'https://bitcoin-invest.example/problems/invalid-amount',
        status: 400,
      });
      expect(await balanceInDatabase()).toBe(5000n);
      expect(await testApp.prisma.ledgerEntry.count()).toBe(0);
      expect(testApp.notifications.jobs).toHaveLength(0);
    },
  );

  it('cenário 3: grava a linha DEPOSIT em ledger_entries', async () => {
    const response = await deposit({ amount: '100.00' });
    const body = response.json<{ id: string; occurredAt: string }>();

    const entries = await testApp.prisma.ledgerEntry.findMany({ where: { accountId } });
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      id: body.id,
      type: 'DEPOSIT',
      amountCents: 10000n,
      sats: null,
      priceCents: null,
      investmentId: null,
      occurredAt: new Date(body.occurredAt),
    });
    expect(testApp.notifications.jobs[0]?.data.operationId).toBe(entries[0]?.operationId);
  });

  it('depósitos concorrentes somam todos os valores', async () => {
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => deposit({ amount: '10.00' })),
    );

    expect(responses.map((response) => response.statusCode)).toEqual([201, 201, 201, 201, 201]);
    expect(await balanceInDatabase()).toBe(10000n);
    expect(await testApp.prisma.ledgerEntry.count({ where: { accountId } })).toBe(5);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await deposit({ amount: '100.00' }, null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
    expect(await balanceInDatabase()).toBe(5000n);
    expect(testApp.notifications.jobs).toHaveLength(0);
  });
});
