import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount, insertLedgerEntry } from '../../support/db-fixtures.js';
import { FakeClock } from '../../support/fakes/fake-clock.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const MS_PER_DAY = 86_400_000;
/** 2026-10-27 10:00 em São Paulo. */
const NOW = '2026-10-27T13:00:00.000Z';

type StatementBody = {
  from: string;
  to: string;
  entries: {
    id: string;
    type: 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT';
    amount: string;
    btcAmount: string | null;
    price: string | null;
    occurredAt: string;
  }[];
};

describe('GET /v1/statement', () => {
  let testApp: TestApp;
  let clock: FakeClock;
  let accountId: string;
  let accessToken: string;

  const getStatement = (query = '', token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: `/v1/statement${query}`,
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  const post = (url: string, amount: string) =>
    testApp.app.inject({
      method: 'POST',
      url,
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { amount },
    });

  const deposit = (amountCents: bigint, occurredAt: string) =>
    insertLedgerEntry(testApp.prisma, {
      accountId,
      type: 'DEPOSIT',
      amountCents,
      occurredAt: new Date(occurredAt),
    });

  beforeAll(async () => {
    clock = new FakeClock(NOW);
    testApp = createTestApp({ clock });
    await testApp.app.ready();
  });

  beforeEach(async () => {
    clock.set(NOW);
    testApp.quotes.reset();
    const account = await insertAccount(testApp.prisma, { balanceCents: 0n });
    accountId = account.id;
    accessToken = testApp.app.jwt.sign({ sub: accountId });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: sem intervalo, só aparecem os últimos 90 dias', async () => {
    clock.set(new Date(Date.parse(NOW) - 100 * MS_PER_DAY));
    expect((await post('/v1/deposits', '100.00')).statusCode).toBe(201);
    clock.set(new Date(Date.parse(NOW) - 10 * MS_PER_DAY));
    expect((await post('/v1/deposits', '50.00')).statusCode).toBe(201);
    clock.set(NOW);

    const response = await getStatement();

    expect(response.statusCode).toBe(200);
    const body = response.json<StatementBody>();
    expect(body.from).toBe('2026-07-30');
    expect(body.to).toBe('2026-10-27');
    expect(body.entries).toEqual([
      {
        id: expect.any(String) as unknown,
        type: 'DEPOSIT',
        amount: '50.00',
        btcAmount: null,
        price: null,
        occurredAt: '2026-10-17T13:00:00.000Z',
      },
    ]);
  });

  it('cenário 2: bordas inclusivas em America/Sao_Paulo', async () => {
    // 2026-09-30 23:59 SP (fora), 2026-10-01 00:00 SP, 2026-10-15 23:59 SP, 2026-10-16 00:00 SP (fora).
    await deposit(100n, '2026-10-01T02:59:59.999Z');
    const first = await deposit(200n, '2026-10-01T03:00:00.000Z');
    const last = await deposit(300n, '2026-10-16T02:59:00.000Z');
    await deposit(400n, '2026-10-16T03:00:00.000Z');

    const response = await getStatement('?from=2026-10-01&to=2026-10-15');

    expect(response.statusCode).toBe(200);
    const body = response.json<StatementBody>();
    expect(body.from).toBe('2026-10-01');
    expect(body.to).toBe('2026-10-15');
    expect(body.entries.map((entry) => entry.id)).toEqual([first.id, last.id]);
    expect(body.entries.map((entry) => entry.amount)).toEqual(['2.00', '3.00']);
  });

  it('cenário 3: só from (30 dias atrás) → até hoje', async () => {
    await deposit(100n, '2026-09-26T12:00:00.000Z');
    const inside = await deposit(200n, '2026-09-27T12:00:00.000Z');
    const today = await deposit(300n, '2026-10-27T12:59:00.000Z');

    const body = (await getStatement('?from=2026-09-27')).json<StatementBody>();

    expect(body.from).toBe('2026-09-27');
    expect(body.to).toBe('2026-10-27');
    expect(body.entries.map((entry) => entry.id)).toEqual([inside.id, today.id]);
  });

  it.each([
    '?from=2026-10-27&to=2026-01-01',
    '?from=2026-13-01',
    '?to=27/10/2026',
    '?from=2025-10-26&to=2026-10-27',
  ])('cenário 4: %s → 400 invalid-date-range', async (query) => {
    const response = await getStatement(query);

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/invalid-date-range',
      status: 400,
    });
  });

  it('fluxo depósito → compra → resgate parcial gera 4 entradas em ordem', async () => {
    testApp.quotes.quote = { buyPriceCents: 49900000n, sellPriceCents: 50000000n };
    expect((await post('/v1/deposits', '1000.00')).statusCode).toBe(201);
    clock.advance(60_000);
    expect((await post('/v1/purchases', '400.00')).statusCode).toBe(201);
    clock.advance(60_000);
    expect((await post('/v1/redemptions', '200.00')).statusCode).toBe(201);

    const body = (await getStatement()).json<StatementBody>();

    expect(body.entries.map((entry) => entry.type)).toEqual([
      'DEPOSIT',
      'PURCHASE',
      'REDEMPTION',
      'REINVESTMENT',
    ]);
    const [depositEntry, purchase, redemption, reinvestment] = body.entries;
    expect(depositEntry).toMatchObject({ amount: '1000.00', btcAmount: null, price: null });
    expect(purchase).toMatchObject({
      amount: '400.00',
      btcAmount: '0.00080000',
      price: '500000.00',
      occurredAt: '2026-10-27T13:01:00.000Z',
    });
    // toSell = ⌈20000 × 10⁸ ÷ 49900000⌉ = 40081 sats; residual = 80000 − 40081.
    expect(redemption).toMatchObject({
      amount: '200.00',
      btcAmount: '0.00040081',
      price: '499000.00',
      occurredAt: '2026-10-27T13:02:00.000Z',
    });
    expect(reinvestment).toMatchObject({
      btcAmount: '0.00039919',
      price: purchase?.price,
      occurredAt: redemption?.occurredAt,
    });
    expect(redemption && reinvestment && redemption.id < reinvestment.id).toBe(true);
  });

  it('mesmo occurredAt → desempate por id ascendente', async () => {
    const occurredAt = new Date('2026-10-20T12:00:00.000Z');
    const second = await insertLedgerEntry(testApp.prisma, {
      id: '0192f0c4-0000-7000-8000-0000000000b2',
      accountId,
      type: 'DEPOSIT',
      amountCents: 200n,
      occurredAt,
    });
    const first = await insertLedgerEntry(testApp.prisma, {
      id: '0192f0c4-0000-7000-8000-0000000000b1',
      accountId,
      type: 'DEPOSIT',
      amountCents: 100n,
      occurredAt,
    });

    const body = (await getStatement()).json<StatementBody>();

    expect(body.entries.map((entry) => entry.id)).toEqual([first.id, second.id]);
  });

  it('entradas de outra conta não aparecem', async () => {
    const other = await insertAccount(testApp.prisma);
    await insertLedgerEntry(testApp.prisma, {
      accountId: other.id,
      type: 'DEPOSIT',
      amountCents: 100n,
      occurredAt: new Date('2026-10-20T12:00:00.000Z'),
    });

    const response = await getStatement();

    expect(response.statusCode).toBe(200);
    expect(response.json<StatementBody>().entries).toEqual([]);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getStatement('', null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
