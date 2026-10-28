import { STATUS_CODES } from 'node:http';

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { hasZodFastifySchemaValidationErrors } from 'fastify-type-provider-zod';

import {
  notFound,
  rateLimited,
  unexpected,
  validationFailed,
  type AppError,
  type FieldError,
} from '../../application/app-error.js';
import { invalidAmount, invalidDateRange } from '../../domain/domain-error.js';

const PROBLEM_BASE_URL = 'https://bitcoin-invest.example/problems';
const PROBLEM_CONTENT_TYPE = 'application/problem+json';
const DATE_FIELDS = new Set(['from', 'to']);
const DEFAULT_RETRY_AFTER_SECONDS = 60;

export type Problem = {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly detail: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly errors?: readonly FieldError[];
};

const problem = (
  suffix: string,
  status: number,
  title: string,
  detail: string,
  headers: Record<string, string> = {},
): Problem => ({ type: `${PROBLEM_BASE_URL}/${suffix}`, title, status, detail, headers });

/** Mapeador único `kind → status + problem+json` (contracts/http-api.md › Erros). */
export function problemFor(error: AppError): Problem {
  switch (error.kind) {
    case 'ValidationFailed':
      return {
        ...problem('validation-failed', 400, 'Validation failed', 'The request is malformed.'),
        errors: error.errors,
      };
    case 'InvalidAmount':
      return problem(
        'invalid-amount',
        400,
        'Invalid amount',
        'The amount must be a positive decimal with at most 2 decimal places.',
      );
    case 'InvalidDateRange':
      return problem(
        'invalid-date-range',
        400,
        'Invalid date range',
        'Dates must be YYYY-MM-DD, the start must not be after the end and the range must not exceed 366 days.',
      );
    case 'InvalidCredentials':
      return problem(
        'invalid-credentials',
        401,
        'Invalid credentials',
        'Email or password is incorrect.',
      );
    case 'Unauthenticated':
      return problem(
        'unauthenticated',
        401,
        'Unauthenticated',
        'A valid access token is required.',
        { 'www-authenticate': 'Bearer' },
      );
    case 'NotFound':
      return problem('not-found', 404, 'Not found', 'The requested resource does not exist.');
    case 'EmailAlreadyRegistered':
      return problem(
        'email-already-registered',
        409,
        'Email already registered',
        'An account with this email already exists.',
      );
    case 'InsufficientBalance':
      return problem(
        'insufficient-balance',
        422,
        'Insufficient balance',
        'The requested amount exceeds the available balance.',
      );
    case 'RedemptionExceedsAvailable':
      return problem(
        'redemption-exceeds-available',
        422,
        'Redemption exceeds available value',
        'The requested amount exceeds the current value of the investments.',
      );
    case 'RateLimited':
      return problem('rate-limited', 429, 'Too many requests', 'Request limit exceeded.', {
        'retry-after': String(error.retryAfterSeconds),
      });
    case 'QuoteUnavailable':
      return problem(
        'quote-unavailable',
        503,
        'Quote unavailable',
        'The bitcoin quote is temporarily unavailable.',
        { 'retry-after': '10' },
      );
    case 'PersistenceFailure':
    case 'Unexpected':
      return problem('internal-error', 500, 'Internal error', 'An unexpected error occurred.');
    default:
      return assertNever(error);
  }
}

function assertNever(value: never): never {
  throw new Error(`Erro não mapeado: ${JSON.stringify(value)}`);
}

const instanceOf = (request: FastifyRequest): string => request.url.split('?')[0] ?? request.url;

type ProblemBody = Omit<Problem, 'headers'> & {
  readonly instance: string;
  readonly requestId: string;
};

function writeProblem(
  reply: FastifyReply,
  request: FastifyRequest,
  { headers, ...body }: Omit<Problem, 'detail'> & { detail?: string },
): FastifyReply {
  const payload = { ...body, instance: instanceOf(request), requestId: request.id } as ProblemBody;
  return reply.code(body.status).headers(headers).type(PROBLEM_CONTENT_TYPE).send(payload);
}

export function sendProblem(
  reply: FastifyReply,
  request: FastifyRequest,
  error: AppError,
): FastifyReply {
  return writeProblem(reply, request, problemFor(error));
}

type HttpError = { statusCode?: unknown; retryAfterSeconds?: unknown };

/** Converte erros de validação (Zod), rate limit e 4xx do framework; o resto vira `Unexpected`. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const fields = error.validation.map(({ instancePath, message }) => ({
        field: instancePath.replace(/^\//, '').replaceAll('/', '.'),
        message: message ?? 'Invalid value',
      }));
      const fieldNames = fields.map(({ field }) => field.split('.')[0] ?? '');

      if (fieldNames.includes('amount')) return sendProblem(reply, request, invalidAmount());
      if (fieldNames.some((name) => DATE_FIELDS.has(name))) {
        return sendProblem(reply, request, invalidDateRange());
      }
      return sendProblem(reply, request, validationFailed(fields));
    }

    const { statusCode, retryAfterSeconds } = (error ?? {}) as HttpError;

    if (statusCode === 429) {
      const retryAfter =
        typeof retryAfterSeconds === 'number'
          ? retryAfterSeconds
          : Number(reply.getHeader('retry-after')) || DEFAULT_RETRY_AFTER_SECONDS;
      return sendProblem(reply, request, rateLimited(retryAfter));
    }

    if (typeof statusCode === 'number' && statusCode >= 400 && statusCode < 500) {
      if (statusCode === 400) {
        const message = error instanceof Error ? error.message : 'Malformed request';
        return sendProblem(reply, request, validationFailed([{ field: 'body', message }]));
      }
      return writeProblem(reply, request, {
        type: 'about:blank',
        title: STATUS_CODES[statusCode] ?? 'Client Error',
        status: statusCode,
        headers: {},
      });
    }

    request.log.error({ err: error }, 'Erro inesperado');
    return sendProblem(reply, request, unexpected(error));
  });

  app.setNotFoundHandler((request, reply) => sendProblem(reply, request, notFound()));
}
