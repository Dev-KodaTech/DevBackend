import fastify, { type FastifyInstance } from 'fastify';
import {
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import {
  emailAlreadyRegistered,
  invalidCredentials,
  notFound,
  persistenceFailure,
  quoteUnavailable,
  rateLimited,
  unauthenticated,
  unexpected,
  validationFailed,
  type AppError,
} from '../../../../../src/shared/application/app-error.js';
import {
  insufficientBalance,
  invalidAmount,
  invalidDateRange,
  redemptionExceedsAvailable,
} from '../../../../../src/shared/domain/domain-error.js';
import {
  problemFor,
  registerErrorHandler,
  sendProblem,
} from '../../../../../src/shared/interface/http/problem-details.js';

const BASE = 'https://bitcoin-invest.example/problems';

describe('problemFor', () => {
  it.each<[AppError, number, string, string]>([
    [validationFailed([]), 400, 'validation-failed', 'Validation failed'],
    [invalidAmount(), 400, 'invalid-amount', 'Invalid amount'],
    [invalidDateRange(), 400, 'invalid-date-range', 'Invalid date range'],
    [invalidCredentials(), 401, 'invalid-credentials', 'Invalid credentials'],
    [unauthenticated(), 401, 'unauthenticated', 'Unauthenticated'],
    [notFound(), 404, 'not-found', 'Not found'],
    [emailAlreadyRegistered(), 409, 'email-already-registered', 'Email already registered'],
    [insufficientBalance(), 422, 'insufficient-balance', 'Insufficient balance'],
    [
      redemptionExceedsAvailable(),
      422,
      'redemption-exceeds-available',
      'Redemption exceeds available value',
    ],
    [rateLimited(30), 429, 'rate-limited', 'Too many requests'],
    [quoteUnavailable(), 503, 'quote-unavailable', 'Quote unavailable'],
    [persistenceFailure(), 500, 'internal-error', 'Internal error'],
    [unexpected(new Error('boom')), 500, 'internal-error', 'Internal error'],
  ])('%o → %i %s', (error, status, suffix, title) => {
    const problem = problemFor(error);

    expect(problem.status).toBe(status);
    expect(problem.type).toBe(`${BASE}/${suffix}`);
    expect(problem.title).toBe(title);
    expect(problem.detail.length).toBeGreaterThan(0);
  });

  it('Unauthenticated define WWW-Authenticate: Bearer', () => {
    expect(problemFor(unauthenticated()).headers).toEqual({ 'www-authenticate': 'Bearer' });
  });

  it('QuoteUnavailable define Retry-After: 10', () => {
    expect(problemFor(quoteUnavailable()).headers).toEqual({ 'retry-after': '10' });
  });

  it('RateLimited define Retry-After com os segundos restantes', () => {
    expect(problemFor(rateLimited(42)).headers).toEqual({ 'retry-after': '42' });
  });

  it('ValidationFailed inclui errors[]', () => {
    const errors = [{ field: 'email', message: 'Invalid email' }];

    expect(problemFor(validationFailed(errors)).errors).toEqual(errors);
    expect(problemFor(invalidAmount()).errors).toBeUndefined();
  });
});

describe('registerErrorHandler', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = fastify();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    registerErrorHandler(app);

    const routes = app.withTypeProvider<ZodTypeProvider>();
    routes.post(
      '/amounts',
      { schema: { body: z.object({ amount: z.string().regex(/^\d+$/) }) } },
      () => ({}),
    );
    routes.get(
      '/statement',
      {
        schema: {
          querystring: z.object({ from: z.iso.date().optional(), to: z.iso.date().optional() }),
        },
      },
      () => ({}),
    );
    routes.post(
      '/accounts',
      { schema: { body: z.object({ name: z.string().min(1), email: z.email() }) } },
      () => ({}),
    );
    routes.post('/small', { bodyLimit: 10 }, () => ({}));
    routes.get('/explode', () => {
      throw new Error('SELECT * FROM accounts -- connection refused');
    });
    routes.get('/problem', (request, reply) => sendProblem(reply, request, unauthenticated()));
    routes.get('/rate-limited', () => {
      throw Object.assign(new Error('Rate limit exceeded'), {
        statusCode: 429,
        retryAfterSeconds: 7,
      });
    });

    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  const expectProblemShape = (body: Record<string, unknown>, url: string) => {
    expect(body['instance']).toBe(url);
    expect(typeof body['requestId']).toBe('string');
  };

  it('erro Zod no campo amount → 400 invalid-amount', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/amounts',
      payload: { amount: '1.5x' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    const body = response.json<Record<string, unknown>>();
    expect(body).toMatchObject({ type: `${BASE}/invalid-amount`, status: 400 });
    expectProblemShape(body, '/amounts');
  });

  it('amount ausente → 400 invalid-amount', async () => {
    const response = await app.inject({ method: 'POST', url: '/amounts', payload: {} });

    expect(response.json()).toMatchObject({ type: `${BASE}/invalid-amount` });
  });

  it('erro Zod em from/to → 400 invalid-date-range (instance sem query string)', async () => {
    const response = await app.inject({ method: 'GET', url: '/statement?from=27/10/2026' });

    expect(response.statusCode).toBe(400);
    const body = response.json<Record<string, unknown>>();
    expect(body).toMatchObject({ type: `${BASE}/invalid-date-range`, status: 400 });
    expectProblemShape(body, '/statement');
  });

  it('erro Zod nos demais campos → 400 validation-failed com errors[]', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/accounts',
      payload: { name: '', email: 'not-an-email' },
    });

    expect(response.statusCode).toBe(400);
    const body = response.json<{ type: string; errors: { field: string; message: string }[] }>();
    expect(body.type).toBe(`${BASE}/validation-failed`);
    expect(body.errors.map((error) => error.field).sort()).toEqual(['email', 'name']);
    for (const error of body.errors) expect(error.message.length).toBeGreaterThan(0);
  });

  it('JSON malformado → 400 validation-failed', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/accounts',
      headers: { 'content-type': 'application/json' },
      payload: '{"name":',
    });

    expect(response.statusCode).toBe(400);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({ type: `${BASE}/validation-failed`, status: 400 });
  });

  it('415 mantém o status com type about:blank e title igual à frase HTTP', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/accounts',
      headers: { 'content-type': 'text/xml' },
      payload: '<a/>',
    });

    expect(response.statusCode).toBe(415);
    expect(response.headers['content-type']).toContain('application/problem+json');
    const body = response.json<Record<string, unknown>>();
    expect(body).toMatchObject({
      type: 'about:blank',
      title: 'Unsupported Media Type',
      status: 415,
    });
    expectProblemShape(body, '/accounts');
  });

  it('413 mantém o status com type about:blank', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/small',
      payload: { value: 'x'.repeat(100) },
    });

    expect(response.statusCode).toBe(413);
    expect(response.json()).toMatchObject({
      type: 'about:blank',
      title: 'Payload Too Large',
      status: 413,
    });
  });

  it('rota inexistente → 404 not-found', async () => {
    const response = await app.inject({ method: 'GET', url: '/nope' });

    expect(response.statusCode).toBe(404);
    expect(response.headers['content-type']).toContain('application/problem+json');
    const body = response.json<Record<string, unknown>>();
    expect(body).toMatchObject({ type: `${BASE}/not-found`, status: 404 });
    expectProblemShape(body, '/nope');
  });

  it('erro inesperado → 500 internal-error sem stack, SQL ou mensagem da biblioteca', async () => {
    const response = await app.inject({ method: 'GET', url: '/explode' });

    expect(response.statusCode).toBe(500);
    expect(response.json()).toMatchObject({ type: `${BASE}/internal-error`, status: 500 });
    expect(response.body).not.toMatch(/SELECT|connection refused|stack|at /);
  });

  it('erro 429 → rate-limited com Retry-After', async () => {
    const response = await app.inject({ method: 'GET', url: '/rate-limited' });

    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toBe('7');
    expect(response.json()).toMatchObject({ type: `${BASE}/rate-limited`, status: 429 });
  });

  it('sendProblem escreve problem+json com headers, instance e requestId', async () => {
    const response = await app.inject({ method: 'GET', url: '/problem?x=1' });

    expect(response.statusCode).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(response.headers['content-type']).toContain('application/problem+json');
    const body = response.json<Record<string, unknown>>();
    expect(body).toMatchObject({ type: `${BASE}/unauthenticated`, title: 'Unauthenticated' });
    expectProblemShape(body, '/problem');
  });
});
