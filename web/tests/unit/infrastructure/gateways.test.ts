import { describe, expect, it, vi } from 'vitest';
import { btc } from '../../../src/domain/bitcoin-amount';
import type { CivilDate } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import {
  createAuthGateway,
  createInvestmentGateway,
  createQuoteGateway,
  createStatementGateway,
  createWalletGateway,
} from '../../../src/infrastructure/gateways';
import { createHttpClient } from '../../../src/infrastructure/http/http-client';

const ID = '0192f0c4-0000-7000-8000-000000000001';
const urlOf = (input: RequestInfo | URL | undefined): string =>
  input instanceof Request ? input.url : (input?.toString() ?? '');

const TOKEN = 'jwt';

const stub = (status: number, body: unknown) => {
  const fetchImpl = vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
  const http = createHttpClient({ getToken: () => TOKEN, fetchImpl });
  const sent = () => {
    const [url, init] = fetchImpl.mock.calls[0] ?? [];
    const headers = new Headers(init?.headers);
    return {
      url: urlOf(url),
      method: init?.method,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
      authorization: headers.get('Authorization'),
    };
  };
  return { http, sent };
};

const failing = (exception: Error) => {
  const fetchImpl = vi.fn<typeof fetch>(() => Promise.reject(exception));
  return createHttpClient({ getToken: () => TOKEN, fetchImpl });
};

describe('AuthGateway', () => {
  it('register: POST /v1/accounts sem Authorization', async () => {
    const { http, sent } = stub(201, {
      id: ID,
      name: 'Ana',
      email: 'ana@example.com',
      createdAt: '2026-10-27T13:00:00.000Z',
    });
    const result = await createAuthGateway(http).register({
      name: 'Ana',
      email: 'ana@example.com',
      password: 's3nh4-forte',
    });
    expect(sent()).toEqual({
      url: '/v1/accounts',
      method: 'POST',
      body: { name: 'Ana', email: 'ana@example.com', password: 's3nh4-forte' },
      authorization: null,
    });
    expect(result).toEqual({
      isOk: true,
      value: {
        id: ID,
        name: 'Ana',
        email: 'ana@example.com',
        createdAt: new Date('2026-10-27T13:00:00Z'),
      },
    });
  });

  it('login: POST /v1/auth/login sem Authorization, devolve { token, expiresInSeconds }', async () => {
    const { http, sent } = stub(200, { accessToken: 'abc', tokenType: 'Bearer', expiresIn: 3600 });
    const result = await createAuthGateway(http).login({ email: 'a@b.c', password: 'x' });
    expect(sent()).toEqual({
      url: '/v1/auth/login',
      method: 'POST',
      body: { email: 'a@b.c', password: 'x' },
      authorization: null,
    });
    expect(result).toEqual({ isOk: true, value: { token: 'abc', expiresInSeconds: 3600 } });
  });
});

describe('WalletGateway', () => {
  it('getBalance: GET /v1/balance autenticado', async () => {
    const { http, sent } = stub(200, { balance: '150.00' });
    const result = await createWalletGateway(http).getBalance();
    expect(sent()).toMatchObject({
      url: '/v1/balance',
      method: 'GET',
      authorization: `Bearer ${TOKEN}`,
    });
    expect(result).toEqual({ isOk: true, value: { balance: money(15000n) } });
  });

  it('deposit: POST /v1/deposits com amount via toDecimalString', async () => {
    const { http, sent } = stub(201, {
      id: ID,
      amount: '1234.56',
      balance: '1284.56',
      occurredAt: '2026-10-27T13:05:00.000Z',
    });
    const result = await createWalletGateway(http).deposit({ amount: money(123456n) });
    expect(sent()).toMatchObject({
      url: '/v1/deposits',
      method: 'POST',
      body: { amount: '1234.56' },
      authorization: `Bearer ${TOKEN}`,
    });
    expect(result).toEqual({
      isOk: true,
      value: {
        id: ID,
        amount: money(123456n),
        balance: money(128456n),
        occurredAt: new Date('2026-10-27T13:05:00Z'),
      },
    });
  });
});

describe('QuoteGateway', () => {
  it('getCurrent: GET /v1/quotes/current', async () => {
    const { http, sent } = stub(200, {
      buyPrice: '350000.00',
      sellPrice: '500000.00',
      quotedAt: '2026-10-30T16:10:00.000Z',
    });
    const result = await createQuoteGateway(http).getCurrent();
    expect(sent()).toMatchObject({ url: '/v1/quotes/current', method: 'GET' });
    expect(result).toEqual({
      isOk: true,
      value: {
        buyPrice: money(35000000n),
        sellPrice: money(50000000n),
        quotedAt: new Date('2026-10-30T16:10:00Z'),
      },
    });
  });

  it('getHistory: GET /v1/quotes/history devolve a lista de pontos', async () => {
    const { http, sent } = stub(200, {
      points: [{ slotAt: '2026-10-30T16:10:00.000Z', buyPrice: '1.00', sellPrice: '2.00' }],
    });
    const result = await createQuoteGateway(http).getHistory();
    expect(sent()).toMatchObject({ url: '/v1/quotes/history', method: 'GET' });
    expect(result).toEqual({
      isOk: true,
      value: [
        {
          slotAt: new Date('2026-10-30T16:10:00Z'),
          buyPrice: money(100n),
          sellPrice: money(200n),
        },
      ],
    });
  });
});

describe('InvestmentGateway', () => {
  it('purchase: POST /v1/purchases', async () => {
    const { http, sent } = stub(201, {
      investmentId: ID,
      amountInvested: '500.00',
      btcAmount: '0.00100000',
      price: '500000.00',
      purchasedAt: '2026-10-27T13:10:00.000Z',
      balance: '500.00',
    });
    const result = await createInvestmentGateway(http).purchase({ amount: money(50000n) });
    expect(sent()).toMatchObject({
      url: '/v1/purchases',
      method: 'POST',
      body: { amount: '500.00' },
    });
    expect(result.isOk && result.value.btcAmount).toEqual(btc(100000n));
  });

  it('redeem: POST /v1/redemptions', async () => {
    const { http, sent } = stub(201, {
      redemptionId: ID,
      amountRedeemed: '200.00',
      btcSold: '0.00040000',
      price: '500000.00',
      occurredAt: '2026-10-27T13:15:00.000Z',
      balance: '800.00',
      closedInvestmentIds: [ID],
      reinvestment: null,
    });
    const result = await createInvestmentGateway(http).redeem({ amount: money(20000n) });
    expect(sent()).toMatchObject({
      url: '/v1/redemptions',
      method: 'POST',
      body: { amount: '200.00' },
    });
    expect(result.isOk && result.value.reinvestment).toBeNull();
  });

  it('listPositions: GET /v1/investments', async () => {
    const { http, sent } = stub(200, {
      investments: [],
      quote: { buyPrice: '500000.00', quotedAt: '2026-10-27T13:15:00.000Z' },
    });
    const result = await createInvestmentGateway(http).listPositions();
    expect(sent()).toMatchObject({ url: '/v1/investments', method: 'GET' });
    expect(result).toEqual({
      isOk: true,
      value: {
        investments: [],
        quote: { buyPrice: money(50000000n), quotedAt: new Date('2026-10-27T13:15:00Z') },
      },
    });
  });

  it('getDailyVolume: GET /v1/volume/daily', async () => {
    const { http, sent } = stub(200, {
      date: '2026-10-30',
      btcBought: '0.00300000',
      btcSold: '0.00050000',
    });
    const result = await createInvestmentGateway(http).getDailyVolume();
    expect(sent()).toMatchObject({ url: '/v1/volume/daily', method: 'GET' });
    expect(result).toEqual({
      isOk: true,
      value: { date: '2026-10-30', btcBought: btc(300000n), btcSold: btc(50000n) },
    });
  });
});

describe('StatementGateway', () => {
  const body = { from: '2026-08-01', to: '2026-10-30', entries: [] };

  it('list sem filtro omite from e to', async () => {
    const { http, sent } = stub(200, body);
    const result = await createStatementGateway(http).list({});
    expect(sent()).toMatchObject({ url: '/v1/statement', method: 'GET' });
    expect(result).toEqual({ isOk: true, value: body });
  });

  it('list com filtro envia from e to sem conversão', async () => {
    const { http, sent } = stub(200, body);
    await createStatementGateway(http).list({
      from: '2026-10-01' as CivilDate,
      to: '2026-10-30' as CivilDate,
    });
    expect(sent().url).toBe('/v1/statement?from=2026-10-01&to=2026-10-30');
  });

  it('list com só from omite to', async () => {
    const { http, sent } = stub(200, body);
    await createStatementGateway(http).list({ from: '2026-10-01' as CivilDate });
    expect(sent().url).toBe('/v1/statement?from=2026-10-01');
  });
});

describe('operações financeiras sem resposta → OutcomeUnknown', () => {
  const failures = [new TypeError('Failed to fetch'), new DOMException('t', 'TimeoutError')];

  it.each(failures)('deposit, purchase e redeem com %s', async (exception) => {
    const http = failing(exception);
    const amount = money(100n);
    const outcome = { isOk: false, error: { kind: 'OutcomeUnknown' } };
    expect(await createWalletGateway(http).deposit({ amount })).toEqual(outcome);
    expect(await createInvestmentGateway(http).purchase({ amount })).toEqual(outcome);
    expect(await createInvestmentGateway(http).redeem({ amount })).toEqual(outcome);
  });

  it('consultas mantêm NetworkError', async () => {
    const http = failing(new TypeError('Failed to fetch'));
    expect(await createWalletGateway(http).getBalance()).toEqual({
      isOk: false,
      error: { kind: 'NetworkError' },
    });
  });
});
