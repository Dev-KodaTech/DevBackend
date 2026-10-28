import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createTestApp, type TestApp } from '../../support/test-app.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('POST /v1/accounts', () => {
  let testApp: TestApp;

  const register = (payload: Record<string, unknown>) =>
    testApp.app.inject({ method: 'POST', url: '/v1/accounts', payload });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 1: cria a conta com saldo 0 e não devolve credenciais', async () => {
    const response = await register({
      name: 'Ana Souza',
      email: 'ana@example.com',
      password: 's3nh4-forte',
    });

    expect(response.statusCode).toBe(201);
    const body = response.json<Record<string, unknown>>();
    expect(body).toEqual({
      id: expect.stringMatching(UUID_PATTERN) as unknown,
      name: 'Ana Souza',
      email: 'ana@example.com',
      createdAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as unknown,
    });
    expect(body).not.toHaveProperty('password');
    expect(body).not.toHaveProperty('passwordHash');

    const stored = await testApp.prisma.account.findUniqueOrThrow({
      where: { id: body['id'] as string },
    });
    expect(stored.balanceCents).toBe(0n);
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it('cenário 2: e-mail já cadastrado com outra caixa → 409 email-already-registered', async () => {
    await register({ name: 'Ana Souza', email: 'ana@example.com', password: 's3nh4-forte' });

    const response = await register({
      name: 'Ana Souza',
      email: 'ANA@Example.com',
      password: 'outra-senha',
    });

    expect(response.statusCode).toBe(409);
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/email-already-registered',
      status: 409,
    });
  });

  it.each([
    ['e-mail inválido', { name: 'Ana', email: 'nao-e-email', password: 's3nh4-forte' }, 'email'],
    ['nome vazio', { name: '', email: 'ana@example.com', password: 's3nh4-forte' }, 'name'],
    [
      'nome só com espaços',
      { name: '   ', email: 'ana@example.com', password: 's3nh4-forte' },
      'name',
    ],
    [
      'nome com 121 caracteres',
      { name: 'a'.repeat(121), email: 'ana@example.com', password: 's3nh4-forte' },
      'name',
    ],
    [
      'senha com 7 caracteres',
      { name: 'Ana', email: 'ana@example.com', password: '1234567' },
      'password',
    ],
    [
      'senha com 129 caracteres',
      { name: 'Ana', email: 'ana@example.com', password: 'a'.repeat(129) },
      'password',
    ],
  ])('%s → 400 validation-failed', async (_case, payload, field) => {
    const response = await register(payload);

    expect(response.statusCode).toBe(400);
    const body = response.json<{ type: string; errors: { field: string }[] }>();
    expect(body.type).toBe('https://bitcoin-invest.example/problems/validation-failed');
    expect(body.errors.map((error) => error.field)).toContain(field);
  });

  it('aceita nome com 120 caracteres e senhas de 8 e 128 caracteres', async () => {
    const short = await register({
      name: 'a'.repeat(120),
      email: 'curta@example.com',
      password: '12345678',
    });
    const long = await register({
      name: 'Ana',
      email: 'longa@example.com',
      password: 'a'.repeat(128),
    });

    expect(short.statusCode).toBe(201);
    expect(long.statusCode).toBe(201);
  });

  it('cadastros concorrentes com o mesmo e-mail → um 201, um 409 e uma única linha', async () => {
    const payload = { name: 'Ana Souza', email: 'ana@example.com', password: 's3nh4-forte' };

    const responses = await Promise.all([register(payload), register(payload)]);

    expect(responses.map((response) => response.statusCode).sort()).toEqual([201, 409]);
    expect(await testApp.prisma.account.count({ where: { email: 'ana@example.com' } })).toBe(1);
  });
});
