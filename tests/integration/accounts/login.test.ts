import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestApp, type TestApp } from '../../support/test-app.js';

const decodePayload = (token: string): Record<string, unknown> => {
  const [, payload = ''] = token.split('.');
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as Record<string, unknown>;
};

const withoutRequestId = (body: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(body).filter(([key]) => key !== 'requestId'));

describe('POST /v1/auth/login', () => {
  let testApp: TestApp;
  let accountId: string;

  const login = (payload: unknown) =>
    testApp.app.inject({ method: 'POST', url: '/v1/auth/login', payload: payload as object });

  beforeAll(async () => {
    testApp = createTestApp();
    await testApp.app.ready();
  });

  beforeEach(async () => {
    const response = await testApp.app.inject({
      method: 'POST',
      url: '/v1/accounts',
      payload: { name: 'Ana Souza', email: 'ana@example.com', password: 's3nh4-forte' },
    });
    accountId = response.json<{ id: string }>().id;
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('cenário 3: credenciais corretas → 200 com JWT cujo sub é o id da conta', async () => {
    const response = await login({ email: 'ana@example.com', password: 's3nh4-forte' });

    expect(response.statusCode).toBe(200);
    const body = response.json<{ accessToken: string; tokenType: string; expiresIn: number }>();
    expect(body).toEqual({
      accessToken: expect.any(String) as unknown,
      tokenType: 'Bearer',
      expiresIn: 3600,
    });
    const payload = decodePayload(body.accessToken);
    expect(payload['sub']).toBe(accountId);
    expect(Number(payload['exp']) - Number(payload['iat'])).toBe(3600);
  });

  it('cenário 4: e-mail inexistente e senha errada → 401 com corpos idênticos', async () => {
    const wrongPassword = await login({ email: 'ana@example.com', password: 'senha-errada' });
    const unknownEmail = await login({ email: 'bia@example.com', password: 's3nh4-forte' });

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    const wrongBody = withoutRequestId(wrongPassword.json());
    const unknownBody = withoutRequestId(unknownEmail.json());
    expect(wrongBody).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/invalid-credentials',
      status: 401,
    });
    expect(unknownBody).toEqual(wrongBody);
  });

  it.each([
    ['sem senha', { email: 'ana@example.com' }],
    ['sem e-mail', { password: 's3nh4-forte' }],
    ['e-mail não string', { email: 123, password: 's3nh4-forte' }],
  ])('corpo malformado (%s) → 400 validation-failed', async (_case, payload) => {
    const response = await login(payload);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/validation-failed',
    });
  });

  it('JSON inválido → 400 validation-failed', async () => {
    const response = await testApp.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      headers: { 'content-type': 'application/json' },
      payload: '{"email":',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/validation-failed',
    });
  });
});
