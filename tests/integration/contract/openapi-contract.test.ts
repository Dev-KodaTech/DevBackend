import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestApp, type TestApp } from '../../support/test-app.js';

type Operation = {
  responses: Record<string, { content?: Record<string, unknown> }>;
  security?: unknown[];
};
type OpenApiDocument = { openapi: string; paths: Record<string, Record<string, Operation>> };

/** Toda rota de negócio pode devolver 429 e 500 (contracts/http-api.md › Convenções). */
const ALWAYS = ['429', '500'];

/** Rotas e status codes de contracts/http-api.md. */
const CONTRACT: Record<string, Record<string, string[]>> = {
  '/v1/accounts': { post: ['201', '400', '409', ...ALWAYS] },
  '/v1/auth/login': { post: ['200', '400', '401', ...ALWAYS] },
  '/v1/deposits': { post: ['201', '400', '401', ...ALWAYS] },
  '/v1/balance': { get: ['200', '401', ...ALWAYS] },
  '/v1/quotes/current': { get: ['200', '401', '503', ...ALWAYS] },
  '/v1/quotes/history': { get: ['200', '401', ...ALWAYS] },
  '/v1/purchases': { post: ['201', '400', '401', '422', '503', ...ALWAYS] },
  '/v1/redemptions': { post: ['201', '400', '401', '422', '503', ...ALWAYS] },
  '/v1/investments': { get: ['200', '401', '503', ...ALWAYS] },
  '/v1/volume/daily': { get: ['200', '401', ...ALWAYS] },
  '/v1/statement': { get: ['200', '400', '401', ...ALWAYS] },
  '/health': { get: ['200', '503'] },
};

const PUBLIC_ROUTES = new Set(['/v1/accounts', '/v1/auth/login', '/health']);

const sorted = (values: Iterable<string>) => [...values].sort();

describe('contrato OpenAPI (GET /docs/json)', () => {
  let testApp: TestApp;
  let document: OpenApiDocument;

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
    const response = await testApp.app.inject({ method: 'GET', url: '/docs/json' });
    expect(response.statusCode).toBe(200);
    document = response.json<OpenApiDocument>();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('publica OpenAPI 3.1', () => {
    expect(document.openapi).toMatch(/^3\.1\./);
  });

  it('contém exatamente as rotas do contrato', () => {
    const published = Object.entries(document.paths).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`),
    );
    const expected = Object.entries(CONTRACT).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => `${method.toUpperCase()} ${path}`),
    );

    expect(sorted(published)).toEqual(sorted(expected));
  });

  it.each(
    Object.entries(CONTRACT).flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, statuses]) => ({ path, method, statuses })),
    ),
  )('$method $path declara os status codes do contrato', ({ path, method, statuses }) => {
    const operation = document.paths[path]?.[method];

    expect(sorted(Object.keys(operation?.responses ?? {}))).toEqual(sorted(statuses));
  });

  it.each(
    Object.entries(CONTRACT).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => ({ path, method })),
    ),
  )('$method $path descreve os erros como application/problem+json', ({ path, method }) => {
    const responses = document.paths[path]?.[method]?.responses ?? {};
    const errorStatuses = Object.keys(responses).filter(
      (status) => Number(status) >= 400 && !(path === '/health' && status === '503'),
    );

    for (const status of errorStatuses) {
      expect(Object.keys(responses[status]?.content ?? {}), `${status}`).toEqual([
        'application/problem+json',
      ]);
    }
  });

  it.each(
    Object.entries(CONTRACT).flatMap(([path, operations]) =>
      Object.keys(operations).map((method) => ({ path, method })),
    ),
  )('$method $path exige bearerAuth apenas nas rotas autenticadas', ({ path, method }) => {
    const security = document.paths[path]?.[method]?.security;

    if (PUBLIC_ROUTES.has(path)) expect(security).toBeUndefined();
    else expect(security).toEqual([{ bearerAuth: [] }]);
  });
});
