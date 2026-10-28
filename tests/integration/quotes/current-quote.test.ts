import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { RedisQuoteCache } from '../../../src/modules/quotes/infrastructure/redis-quote-cache.js';
import { insertAccount } from '../../support/db-fixtures.js';
import { buildQuote } from '../../support/fakes/fake-quote-provider.js';
import { createTestApp, type TestApp } from '../../support/test-app.js';

describe('GET /v1/quotes/current', () => {
  let testApp: TestApp;
  let accessToken: string;

  const getCurrentQuote = (token: string | null = accessToken) =>
    testApp.app.inject({
      method: 'GET',
      url: '/v1/quotes/current',
      headers: token === null ? {} : { authorization: `Bearer ${token}` },
    });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    testApp.quotes.reset();
    const account = await insertAccount(testApp.prisma);
    accessToken = testApp.app.jwt.sign({ sub: account.id });
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: 200 com buyPrice, sellPrice e quotedAt ≤ agora', async () => {
    const response = await getCurrentQuote();

    expect(response.statusCode).toBe(200);
    const body = response.json<{ buyPrice: string; sellPrice: string; quotedAt: string }>();
    expect(body.buyPrice).toBe('432868.00');
    expect(body.sellPrice).toBe('432869.00');
    expect(body.quotedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(Date.parse(body.quotedAt)).toBeLessThanOrEqual(Date.now());
  });

  it('cenário 2: fonte falhando e Redis vazio → 503 quote-unavailable com Retry-After: 10', async () => {
    testApp.quotes.shouldFail = true;

    const response = await getCurrentQuote();

    expect(response.statusCode).toBe(503);
    expect(response.headers['retry-after']).toBe('10');
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/quote-unavailable',
      status: 503,
    });
  });

  it('cotação em cache há 30 s com a fonte falhando → 200 com a cotação do cache', async () => {
    const fetchedAt = new Date(Date.now() - 30_000);
    const cached = buildQuote(
      { buyPriceCents: 50000000n, sellPriceCents: 50000100n, quotedAt: fetchedAt },
      fetchedAt,
    );
    await new RedisQuoteCache(testApp.redis).setCurrent(cached);
    testApp.quotes.shouldFail = true;

    const response = await getCurrentQuote();

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      buyPrice: '500000.00',
      sellPrice: '500001.00',
      quotedAt: fetchedAt.toISOString(),
    });
    expect(testApp.quotes.calls).toBe(0);
  });

  it('sem token → 401 unauthenticated', async () => {
    const response = await getCurrentQuote(null);

    expect(response.statusCode).toBe(401);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
    });
  });
});
