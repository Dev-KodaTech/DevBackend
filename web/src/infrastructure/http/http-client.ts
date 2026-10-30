import type { z } from 'zod';
import type { ApiError } from '../../application/api-error';
import { err, ok, type Result } from '../../domain/result';
import { mapProblemToApiError } from './api-error-mapper';
import { parseProblem } from './problem-details';

// Fronteira de transporte: toda exceção de fetch, JSON ou timeout é capturada aqui e vira
// ApiError (Princípio III). Nada deste módulo lança.

export interface HttpRequest<T> {
  readonly method: 'GET' | 'POST';
  readonly path: string;
  readonly query?: Readonly<Record<string, string | undefined>>;
  readonly body?: unknown;
  readonly schema: z.ZodType<T>;
  readonly expectedStatus: number;
  readonly auth: boolean;
}

export interface HttpClient {
  request<T>(request: HttpRequest<T>): Promise<Result<T, ApiError>>;
}

export interface HttpClientOptions {
  readonly baseUrl?: string;
  readonly getToken: () => string | null;
  readonly fetchImpl?: typeof fetch;
  readonly timeoutMs?: number;
}

const contractViolation = (reason: string): ApiError => ({ kind: 'ContractViolation', reason });

const buildUrl = (baseUrl: string, path: string, query: HttpRequest<unknown>['query']): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, value);
  }
  const search = params.toString();
  return `${baseUrl}${path}${search === '' ? '' : `?${search}`}`;
};

const errorFromException = (exception: unknown): ApiError => {
  if (exception instanceof DOMException) {
    if (exception.name === 'AbortError' || exception.name === 'TimeoutError') {
      return { kind: 'Timeout' };
    }
  }
  if (exception instanceof TypeError) return { kind: 'NetworkError' };
  return contractViolation('unexpected');
};

const readJson = async (response: Response): Promise<Result<unknown, ApiError>> => {
  const text = await response.text();
  try {
    return ok(JSON.parse(text));
  } catch {
    return err(contractViolation('invalid-json'));
  }
};

export const createHttpClient = ({
  baseUrl = '/v1',
  getToken,
  fetchImpl = globalThis.fetch,
  timeoutMs = 15_000,
}: HttpClientOptions): HttpClient => {
  const headersFor = (method: HttpRequest<unknown>['method'], auth: boolean): Headers => {
    const headers = new Headers({
      Accept: 'application/json, application/problem+json',
      'x-request-id': crypto.randomUUID(),
    });
    if (method === 'POST') headers.set('Content-Type', 'application/json');
    const token = auth ? getToken() : null;
    if (token !== null) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  };

  const decode = async <T>(
    response: Response,
    { schema, expectedStatus }: HttpRequest<T>,
  ): Promise<Result<T, ApiError>> => {
    const isProblem =
      response.headers.get('Content-Type')?.includes('application/problem+json') ?? false;

    if (response.status === expectedStatus && !isProblem) {
      const body = await readJson(response);
      if (!body.isOk) return body;
      const parsed = schema.safeParse(body.value);
      return parsed.success ? ok(parsed.data) : err(contractViolation('schema-mismatch'));
    }

    if (!isProblem) return err(contractViolation('unexpected-status'));

    const body = await readJson(response);
    if (!body.isOk) return body;
    const problem = parseProblem(body.value);
    return problem.isOk ? err(mapProblemToApiError(problem.value, response.headers)) : problem;
  };

  return {
    async request<T>(request: HttpRequest<T>): Promise<Result<T, ApiError>> {
      try {
        const response = await fetchImpl(buildUrl(baseUrl, request.path, request.query), {
          method: request.method,
          headers: headersFor(request.method, request.auth),
          ...(request.body === undefined ? {} : { body: JSON.stringify(request.body) }),
          signal: AbortSignal.timeout(timeoutMs),
        });
        return await decode(response, request);
      } catch (exception) {
        return err(errorFromException(exception));
      }
    },
  };
};
