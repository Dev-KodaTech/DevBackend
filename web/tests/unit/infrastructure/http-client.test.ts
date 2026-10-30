import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createHttpClient } from '../../../src/infrastructure/http/http-client';

const urlOf = (input: RequestInfo | URL | undefined): string =>
  input instanceof Request ? input.url : (input?.toString() ?? '');

const TOKEN = 'segredo.jwt.token';
const schema = z.object({ balance: z.string() });

const json = (status: number, body: unknown, contentType = 'application/json', headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': contentType, ...headers },
  });

const setup = (respond: () => Response | Promise<Response>, token: string | null = TOKEN) => {
  const fetchImpl = vi.fn<typeof fetch>(() => Promise.resolve(respond()));
  const http = createHttpClient({ getToken: () => token, fetchImpl });
  return { http, fetchImpl };
};

const requestOf = (fetchImpl: ReturnType<typeof setup>['fetchImpl']) => {
  const [url, init] = fetchImpl.mock.calls[0] ?? [];
  return { url: urlOf(url), init: init ?? {}, headers: new Headers(init?.headers) };
};

const getBalance = { method: 'GET', path: '/balance', schema, expectedStatus: 200 } as const;

describe('createHttpClient — requisição', () => {
  it('GET autenticado: Accept, Authorization, x-request-id; sem Content-Type', async () => {
    const { http, fetchImpl } = setup(() => json(200, { balance: '1.00' }));
    await http.request({ ...getBalance, auth: true });
    const { url, init, headers } = requestOf(fetchImpl);
    expect(url).toBe('/v1/balance');
    expect(init.method).toBe('GET');
    expect(headers.get('Accept')).toBe('application/json, application/problem+json');
    expect(headers.get('Authorization')).toBe(`Bearer ${TOKEN}`);
    expect(headers.get('x-request-id')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
    expect(headers.has('Content-Type')).toBe(false);
    expect(init.body).toBeUndefined();
  });

  it('POST envia Content-Type e corpo JSON', async () => {
    const { http, fetchImpl } = setup(() => json(201, { balance: '1.00' }));
    await http.request({
      method: 'POST',
      path: '/deposits',
      body: { amount: '1.00' },
      schema,
      expectedStatus: 201,
      auth: true,
    });
    const { init, headers } = requestOf(fetchImpl);
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe('{"amount":"1.00"}');
  });

  it('não envia Authorization com auth: false', async () => {
    const { http, fetchImpl } = setup(() => json(200, { balance: '1.00' }));
    await http.request({ ...getBalance, auth: false });
    expect(requestOf(fetchImpl).headers.has('Authorization')).toBe(false);
  });

  it('não envia Authorization quando getToken devolve null', async () => {
    const { http, fetchImpl } = setup(() => json(200, { balance: '1.00' }), null);
    await http.request({ ...getBalance, auth: true });
    expect(requestOf(fetchImpl).headers.has('Authorization')).toBe(false);
  });

  it('query omite chaves undefined', async () => {
    const { http, fetchImpl } = setup(() => json(200, { balance: '1.00' }));
    await http.request({
      ...getBalance,
      path: '/statement',
      query: { from: '2026-10-01', to: undefined },
      auth: true,
    });
    expect(requestOf(fetchImpl).url).toBe('/v1/statement?from=2026-10-01');
  });

  it('usa AbortSignal.timeout(15 s)', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const { http, fetchImpl } = setup(() => json(200, { balance: '1.00' }));
    await http.request({ ...getBalance, auth: true });
    expect(timeout).toHaveBeenCalledWith(15_000);
    expect(requestOf(fetchImpl).init.signal).toBeInstanceOf(AbortSignal);
    timeout.mockRestore();
  });
});

describe('createHttpClient — resposta', () => {
  it('status esperado + schema ok → ok(value)', async () => {
    const { http } = setup(() => json(200, { balance: '1.00' }));
    expect(await http.request({ ...getBalance, auth: true })).toEqual({
      isOk: true,
      value: { balance: '1.00' },
    });
  });

  it('schema falha → ContractViolation', async () => {
    const { http } = setup(() => json(200, { saldo: '1.00' }));
    const result = await http.request({ ...getBalance, auth: true });
    expect(result.isOk ? null : result.error.kind).toBe('ContractViolation');
  });

  it('JSON inválido → ContractViolation', async () => {
    const { http } = setup(
      () => new Response('<html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
    );
    const result = await http.request({ ...getBalance, auth: true });
    expect(result.isOk ? null : result.error.kind).toBe('ContractViolation');
  });

  it('problem+json → mapeado pelo type', async () => {
    const { http } = setup(() =>
      json(
        503,
        {
          type: 'https://bitcoin-invest.example/problems/quote-unavailable',
          title: 'Quote unavailable',
          status: 503,
          instance: '/v1/quotes/current',
          requestId: 'r',
        },
        'application/problem+json',
        { 'Retry-After': '10' },
      ),
    );
    expect(await http.request({ ...getBalance, auth: true })).toEqual({
      isOk: false,
      error: { kind: 'QuoteUnavailable', retryAfterSeconds: 10 },
    });
  });

  it('problem+json malformado → ContractViolation', async () => {
    const { http } = setup(() => json(500, { oops: true }, 'application/problem+json'));
    const result = await http.request({ ...getBalance, auth: true });
    expect(result.isOk ? null : result.error.kind).toBe('ContractViolation');
  });

  it('status inesperado sem problem → ContractViolation', async () => {
    const { http } = setup(() => json(502, { error: 'bad gateway' }));
    const result = await http.request({ ...getBalance, auth: true });
    expect(result.isOk ? null : result.error.kind).toBe('ContractViolation');
  });

  it('TypeError do fetch → NetworkError', async () => {
    const { http } = setup(() => {
      throw new TypeError('Failed to fetch');
    });
    expect(await http.request({ ...getBalance, auth: true })).toEqual({
      isOk: false,
      error: { kind: 'NetworkError' },
    });
  });

  it.each(['AbortError', 'TimeoutError'])('%s → Timeout', async (name) => {
    const { http } = setup(() => {
      throw new DOMException('aborted', name);
    });
    expect(await http.request({ ...getBalance, auth: true })).toEqual({
      isOk: false,
      error: { kind: 'Timeout' },
    });
  });

  it('nunca lança: exceção desconhecida → ContractViolation', async () => {
    const { http } = setup(() => {
      throw new Error('boom');
    });
    await expect(http.request({ ...getBalance, auth: true })).resolves.toEqual({
      isOk: false,
      error: { kind: 'ContractViolation', reason: 'unexpected' },
    });
  });

  it('nenhum erro contém o token', async () => {
    const failures: (() => Response)[] = [
      () => json(200, { wrong: TOKEN }),
      () => json(401, { token: TOKEN }, 'application/problem+json'),
      () => {
        throw new TypeError(TOKEN);
      },
      () => {
        throw new Error(TOKEN);
      },
    ];
    for (const respond of failures) {
      const { http } = setup(respond);
      const result = await http.request({ ...getBalance, auth: true });
      expect(JSON.stringify(result)).not.toContain(TOKEN);
    }
  });
});
