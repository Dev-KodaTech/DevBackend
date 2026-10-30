import { http, HttpResponse, type HttpHandler } from 'msw';
import { problem, type ProblemBody } from './fixtures';

export type RouteKey =
  | 'POST /v1/accounts'
  | 'POST /v1/auth/login'
  | 'POST /v1/deposits'
  | 'GET /v1/balance'
  | 'GET /v1/quotes/current'
  | 'GET /v1/quotes/history'
  | 'POST /v1/purchases'
  | 'POST /v1/redemptions'
  | 'GET /v1/investments'
  | 'GET /v1/volume/daily'
  | 'GET /v1/statement';

const PUBLIC_ROUTES: ReadonlySet<RouteKey> = new Set(['POST /v1/accounts', 'POST /v1/auth/login']);

export interface LoggedRequest {
  readonly route: RouteKey;
  readonly url: string;
  readonly body: unknown;
}

/** Toda requisição que chegou a um handler, na ordem; base das asserções de "exatamente uma". */
export const requestLog: LoggedRequest[] = [];

export const resetRequestLog = (): void => {
  requestLog.length = 0;
};

export const countRequests = (route: RouteKey): number =>
  requestLog.filter((entry) => entry.route === route).length;

const DEFAULT_RETRY_AFTER: Partial<Record<number, string>> = { 429: '60', 503: '10' };

export const problemResponse = (body: ProblemBody, retryAfter?: number): HttpResponse<string> => {
  const headers = new Headers({ 'Content-Type': 'application/problem+json' });
  const retry = retryAfter === undefined ? DEFAULT_RETRY_AFTER[body.status] : String(retryAfter);
  if (retry !== undefined) headers.set('Retry-After', retry);
  if (body.status === 401 && body.type.endsWith('/unauthenticated')) {
    headers.set('WWW-Authenticate', 'Bearer');
  }
  return new HttpResponse(JSON.stringify(body), { status: body.status, headers });
};

export const json = (body: unknown, status = 200): HttpResponse<string> =>
  new HttpResponse(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const hasBearer = (request: Request): boolean =>
  /^Bearer \S+$/.test(request.headers.get('Authorization') ?? '');

const readBody = async (request: Request): Promise<unknown> => {
  if (request.method !== 'POST') return undefined;
  try {
    return await request.clone().json();
  } catch {
    return undefined;
  }
};

export type RouteResolver = (input: {
  request: Request;
  body: unknown;
}) => Response | Promise<Response>;

/**
 * Handler de uma rota da 001: registra a requisição e, nas rotas protegidas, devolve
 * 401 unauthenticated sem `Authorization: Bearer <token>`.
 */
export const route = (key: RouteKey, resolver: RouteResolver): HttpHandler => {
  const [method, path] = key.split(' ') as ['GET' | 'POST', string];
  const register = method === 'GET' ? http.get : http.post;
  return register(`*${path}`, async ({ request }) => {
    const body = await readBody(request);
    requestLog.push({ route: key, url: request.url, body });
    if (!PUBLIC_ROUTES.has(key) && !hasBearer(request)) {
      return problemResponse(problem('unauthenticated', path));
    }
    return resolver({ request, body });
  });
};

export const pathOf = (key: RouteKey): string => key.split(' ')[1] ?? '';
