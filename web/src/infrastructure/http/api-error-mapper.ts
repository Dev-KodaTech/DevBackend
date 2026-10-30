import type { ApiError } from '../../application/api-error';
import type { ProblemDetails } from '../schemas';

// Mapeamento por sufixo do `type` (não pelo status): o 401 é compartilhado por
// invalid-credentials e unauthenticated (research.md §13). Nenhum ApiError carrega
// detail, requestId ou cabeçalhos.

const DEFAULT_RETRY_AFTER = { rateLimited: 60, quoteUnavailable: 10 } as const;

const SIMPLE_KINDS = {
  'invalid-amount': 'InvalidAmount',
  'invalid-date-range': 'InvalidDateRange',
  'invalid-credentials': 'InvalidCredentials',
  unauthenticated: 'Unauthenticated',
  'not-found': 'NotFound',
  'email-already-registered': 'EmailAlreadyRegistered',
  'insufficient-balance': 'InsufficientBalance',
  'redemption-exceeds-available': 'RedemptionExceedsAvailable',
  'internal-error': 'InternalError',
} as const satisfies Record<string, ApiError['kind']>;

const isSimpleSuffix = (suffix: string): suffix is keyof typeof SIMPLE_KINDS =>
  Object.hasOwn(SIMPLE_KINDS, suffix);

const retryAfterSeconds = (headers: Headers, fallback: number): number => {
  const value = headers.get('Retry-After');
  return value !== null && /^\d+$/.test(value.trim()) ? Number(value) : fallback;
};

const suffixOf = (type: string): string | null => {
  if (type === 'about:blank') return null;
  const match = /\/problems\/([a-z-]+)$/.exec(type);
  return match?.[1] ?? null;
};

export const mapProblemToApiError = (problem: ProblemDetails, headers: Headers): ApiError => {
  const suffix = suffixOf(problem.type);

  if (suffix === 'validation-failed') {
    const fields = (problem.errors ?? []).map(({ field, message }) => ({ field, message }));
    return { kind: 'ValidationFailed', fields };
  }
  if (suffix === 'rate-limited') {
    return {
      kind: 'RateLimited',
      retryAfterSeconds: retryAfterSeconds(headers, DEFAULT_RETRY_AFTER.rateLimited),
    };
  }
  if (suffix === 'quote-unavailable') {
    return {
      kind: 'QuoteUnavailable',
      retryAfterSeconds: retryAfterSeconds(headers, DEFAULT_RETRY_AFTER.quoteUnavailable),
    };
  }
  if (suffix !== null && isSimpleSuffix(suffix)) return { kind: SIMPLE_KINDS[suffix] };

  return { kind: 'ContractViolation', reason: 'unknown-problem-type' };
};
