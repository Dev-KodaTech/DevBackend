import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { insertAccount } from '../../support/db-fixtures.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

const PROBLEMS = 'https://bitcoin-invest.example/problems';

/** Sinais de vazamento de detalhes internos em respostas de erro. */
const LEAK_PATTERNS = [/stack/i, /\bat .+:\d+:\d+/, /SELECT|INSERT|UPDATE .+ SET/, /prisma/i];

describe('rate limit e respostas de erro', () => {
  let testApp: TestApp;

  const login = () =>
    testApp.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'ana@example.com', password: 'senha-errada' },
    });

  const expectNoLeak = (body: string) => {
    for (const pattern of LEAK_PATTERNS) expect(body).not.toMatch(pattern);
  };

  beforeAll(async () => {
    testApp = createTestApp({ rateLimit: { global: 120, auth: 10 } });
    await testApp.app.ready();
  });

  beforeEach(async () => {
    await testApp.resetState();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('11ª chamada de POST /v1/auth/login no mesmo minuto e IP → 429 rate-limited com Retry-After', async () => {
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      expect((await login()).statusCode).toBe(401);
    }

    const response = await login();

    expect(response.statusCode).toBe(429);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
    expect(response.json()).toMatchObject({
      type: `${PROBLEMS}/rate-limited`,
      status: 429,
      instance: '/v1/auth/login',
      requestId: response.headers['x-request-id'],
    });
    expectNoLeak(response.body);
  });

  it('GET /health não é limitado', async () => {
    for (let attempt = 1; attempt <= 125; attempt += 1) {
      const response = await testApp.app.inject({ method: 'GET', url: '/health' });
      expect(response.statusCode).toBe(200);
    }
  });

  it('121ª chamada de uma rota autenticada no mesmo minuto → 429', async () => {
    const account = await insertAccount(testApp.prisma);
    const token = testApp.app.jwt.sign({ sub: account.id });
    const balance = () =>
      testApp.app.inject({
        method: 'GET',
        url: '/v1/balance',
        headers: { authorization: `Bearer ${token}` },
      });

    for (let attempt = 1; attempt <= 120; attempt += 1) {
      expect((await balance()).statusCode).toBe(200);
    }
    const response = await balance();

    expect(response.statusCode).toBe(429);
    expect(response.json()).toMatchObject({ type: `${PROBLEMS}/rate-limited` });
  });

  it('rota inexistente → 404 not-found em problem+json', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/v1/nada-aqui' });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.json()).toMatchObject({
      type: `${PROBLEMS}/not-found`,
      status: 404,
      instance: '/v1/nada-aqui',
    });
    expectNoLeak(response.body);
  });

  it('JSON malformado em POST /v1/deposits → 400 validation-failed', async () => {
    const account = await insertAccount(testApp.prisma);
    const token = testApp.app.jwt.sign({ sub: account.id });

    const response = await testApp.app.inject({
      method: 'POST',
      url: '/v1/deposits',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      payload: '{"amount": "10.00"',
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.json()).toMatchObject({ type: `${PROBLEMS}/validation-failed`, status: 400 });
    expectNoLeak(response.body);
  });

  it('falha de infraestrutura → 500 internal-error sem stack, SQL nem mensagem do Prisma', async () => {
    const account = await insertAccount(testApp.prisma);
    const token = testApp.app.jwt.sign({ sub: account.id });
    // Quebra a tabela de lançamentos para forçar erro do PostgreSQL dentro do Prisma.
    await testApp.prisma.$executeRawUnsafe(
      'ALTER TABLE ledger_entries RENAME TO ledger_entries_off',
    );

    try {
      const response = await testApp.app.inject({
        method: 'POST',
        url: '/v1/deposits',
        headers: { authorization: `Bearer ${token}` },
        payload: { amount: '10.00' },
      });

      expect(response.statusCode).toBe(500);
      expect(response.json()).toMatchObject({ type: `${PROBLEMS}/internal-error`, status: 500 });
      expect(Object.keys(response.json<object>()).sort()).toEqual(
        ['detail', 'instance', 'requestId', 'status', 'title', 'type'].sort(),
      );
      expectNoLeak(response.body);
      expect(response.body).not.toMatch(/ledger_entries/);
    } finally {
      await testApp.prisma.$executeRawUnsafe(
        'ALTER TABLE ledger_entries_off RENAME TO ledger_entries',
      );
    }
  });
});

describe('rate limit atrás do proxy (TRUST_PROXY)', () => {
  const PROXY = '10.203.0.10';
  let behindProxy: TestApp;
  let direct: TestApp;

  const loginFrom = (app: TestApp, remoteAddress: string, forwardedFor?: string) =>
    app.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      remoteAddress,
      headers: forwardedFor === undefined ? {} : { 'x-forwarded-for': forwardedFor },
      payload: { email: 'ana@example.com', password: 'senha-errada' },
    });

  const rateLimitKeys = (app: TestApp) => app.redis.keys('rate-limit:*');

  beforeAll(async () => {
    behindProxy = createTestApp({ rateLimit: { global: 120, auth: 10 }, trustProxy: [PROXY] });
    direct = createTestApp({ rateLimit: { global: 120, auth: 10 } });
    await Promise.all([behindProxy.app.ready(), direct.app.ready()]);
  });

  beforeEach(async () => {
    await behindProxy.resetState();
  });

  afterAll(async () => {
    await Promise.all([behindProxy.close(), direct.close()]);
  });

  it('via proxy confiável, a chave usa o IP do X-Forwarded-For', async () => {
    expect((await loginFrom(behindProxy, PROXY, '203.0.113.7')).statusCode).toBe(401);

    const keys = await rateLimitKeys(behindProxy);
    expect(keys.some((key) => key.endsWith('-203.0.113.7'))).toBe(true);
    expect(keys.some((key) => key.includes(PROXY))).toBe(false);
  });

  it('clientes diferentes atrás do mesmo proxy têm baldes independentes', async () => {
    for (let attempt = 1; attempt <= 10; attempt += 1) {
      expect((await loginFrom(behindProxy, PROXY, '203.0.113.7')).statusCode).toBe(401);
    }

    expect((await loginFrom(behindProxy, PROXY, '203.0.113.7')).statusCode).toBe(429);
    expect((await loginFrom(behindProxy, PROXY, '203.0.113.8')).statusCode).toBe(401);
  });

  it('entrada forjada pelo cliente à esquerda do X-Forwarded-For é ignorada', async () => {
    // O nginx acrescenta o IP real à direita; o cliente só controla o que vem antes.
    await loginFrom(behindProxy, PROXY, '198.51.100.1, 203.0.113.7');

    const keys = await rateLimitKeys(behindProxy);
    expect(keys.some((key) => key.endsWith('-203.0.113.7'))).toBe(true);
    expect(keys.some((key) => key.includes('198.51.100.1'))).toBe(false);
  });

  it('origem fora da lista de proxies: X-Forwarded-For ignorado, vale o IP do socket', async () => {
    await loginFrom(behindProxy, '192.0.2.50', '203.0.113.7');

    const keys = await rateLimitKeys(behindProxy);
    expect(keys.some((key) => key.endsWith('-192.0.2.50'))).toBe(true);
    expect(keys.some((key) => key.includes('203.0.113.7'))).toBe(false);
  });

  it('sem TRUST_PROXY, o X-Forwarded-For nunca é usado', async () => {
    await loginFrom(direct, PROXY, '203.0.113.7');

    const keys = await rateLimitKeys(direct);
    expect(keys.some((key) => key.endsWith(`-${PROXY}`))).toBe(true);
    expect(keys.some((key) => key.includes('203.0.113.7'))).toBe(false);
  });
});
