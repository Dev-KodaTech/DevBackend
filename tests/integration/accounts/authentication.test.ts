import { createHmac } from 'node:crypto';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createTestApp, TEST_JWT_SECRET, type TestApp } from '../../support/test-app.js';

const base64Url = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Assina um JWT HS256 sem passar pela API (para montar tokens expirados). */
const signHs256 = (payload: object, secret = TEST_JWT_SECRET): string => {
  const unsigned = `${base64Url({ alg: 'HS256', typ: 'JWT' })}.${base64Url(payload)}`;
  const signature = createHmac('sha256', secret).update(unsigned).digest('base64url');
  return `${unsigned}.${signature}`;
};

describe('hook authenticate', () => {
  let testApp: TestApp;
  let accountId: string;
  let accessToken: string;

  const callProtected = (authorization?: string) =>
    testApp.app.inject({
      method: 'GET',
      url: '/__test/protected',
      headers: authorization === undefined ? {} : { authorization },
    });

  const expectUnauthenticated = (response: Awaited<ReturnType<typeof callProtected>>) => {
    expect(response.statusCode).toBe(401);
    expect(response.headers['www-authenticate']).toBe('Bearer');
    expect(response.headers['content-type']).toContain('application/problem+json');
    expect(response.json()).toMatchObject({
      type: 'https://bitcoin-invest.example/problems/unauthenticated',
      status: 401,
    });
  };

  beforeAll(async () => {
    testApp = createTestApp();
    const { app } = testApp;
    app.get('/__test/protected', { onRequest: app.authenticate }, (request) => ({
      accountId: request.accountId,
    }));
    await app.ready();
  });

  beforeEach(async () => {
    const registered = await testApp.app.inject({
      method: 'POST',
      url: '/v1/accounts',
      payload: { name: 'Ana Souza', email: 'ana@example.com', password: 's3nh4-forte' },
    });
    accountId = registered.json<{ id: string }>().id;
    const loggedIn = await testApp.app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      payload: { email: 'ana@example.com', password: 's3nh4-forte' },
    });
    accessToken = loggedIn.json<{ accessToken: string }>().accessToken;
  });

  afterAll(async () => {
    await testApp.close();
  });

  it('token válido → 200 com o accountId da conta', async () => {
    const response = await callProtected(`Bearer ${accessToken}`);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ accountId });
  });

  it('cenário 5: sem header Authorization → 401 unauthenticated', async () => {
    expectUnauthenticated(await callProtected());
  });

  it('token malformado → 401 unauthenticated', async () => {
    expectUnauthenticated(await callProtected('Bearer abc'));
  });

  it('assinatura adulterada → 401 unauthenticated', async () => {
    const [header, payload] = accessToken.split('.');
    const forged = signHs256(
      JSON.parse(Buffer.from(payload ?? '', 'base64url').toString('utf8')) as object,
      'another-secret-with-at-least-32-characters',
    );
    const tampered = `${header}.${payload}.${forged.split('.')[2]}`;

    expectUnauthenticated(await callProtected(`Bearer ${tampered}`));
  });

  it('token expirado → 401 unauthenticated', async () => {
    const issuedAt = Math.floor(Date.now() / 1000) - 7200;
    const expired = signHs256({ sub: accountId, iat: issuedAt, exp: issuedAt + 3600 });

    expectUnauthenticated(await callProtected(`Bearer ${expired}`));
  });

  it('token válido de conta inexistente → 401 unauthenticated', async () => {
    await testApp.prisma.account.delete({ where: { id: accountId } });

    expectUnauthenticated(await callProtected(`Bearer ${accessToken}`));
  });

  it('token com sub que não é UUID → 401 unauthenticated', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signHs256({ sub: 'not-a-uuid', iat: now, exp: now + 3600 });

    expectUnauthenticated(await callProtected(`Bearer ${token}`));
  });
});
