import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestApp, type TestApp } from '../../support/test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('GET /health', () => {
  let testApp: TestApp;

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('responde 200 {"status":"ok"} quando PostgreSQL e Redis respondem', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
  });

  it('devolve o x-request-id recebido', async () => {
    const requestId = '0192f0c4-0000-7000-8000-000000000abc';
    const response = await testApp.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': requestId },
    });

    expect(response.headers['x-request-id']).toBe(requestId);
  });

  it('gera um UUID quando o x-request-id está ausente ou é inválido', async () => {
    const missing = await testApp.app.inject({ method: 'GET', url: '/health' });
    const invalid = await testApp.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'not-a-uuid' },
    });

    expect(missing.headers['x-request-id']).toMatch(UUID_PATTERN);
    expect(invalid.headers['x-request-id']).toMatch(UUID_PATTERN);
  });

  it('a rota inexistente devolve problem+json com o requestId', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/v1/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.json()).toMatchObject({
      status: 404,
      requestId: response.headers['x-request-id'],
    });
  });

  it('/docs/json publica OpenAPI 3.1 com a rota de saúde', async () => {
    const response = await testApp.app.inject({ method: 'GET', url: '/docs/json' });

    expect(response.statusCode).toBe(200);
    const document = response.json<{ openapi: string; paths: Record<string, unknown> }>();
    expect(document.openapi).toMatch(/^3\.1\./);
    expect(document.paths).toHaveProperty('/health');
  });
});

describe('GET /health com dependência fora do ar', () => {
  it('responde 503 degraded indicando qual verificação falhou', async () => {
    const testApp = createTestApp();
    await testApp.app.ready();
    testApp.redis.disconnect();

    const response = await testApp.app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: 'degraded',
      checks: { database: 'ok', redis: 'down' },
    });
    await testApp.close();
  });
});
