// Um corpo problem+json por sufixo de `type` da 001 (http-api.md, "Erros").

const TYPE_BASE = 'https://bitcoin-invest.example/problems/';

export const PROBLEMS = {
  'validation-failed': { status: 400, title: 'Validation failed' },
  'invalid-amount': { status: 400, title: 'Invalid amount' },
  'invalid-date-range': { status: 400, title: 'Invalid date range' },
  'invalid-credentials': { status: 401, title: 'Invalid credentials' },
  unauthenticated: { status: 401, title: 'Unauthenticated' },
  'not-found': { status: 404, title: 'Not found' },
  'email-already-registered': { status: 409, title: 'Email already registered' },
  'insufficient-balance': { status: 422, title: 'Insufficient balance' },
  'redemption-exceeds-available': { status: 422, title: 'Redemption exceeds available' },
  'rate-limited': { status: 429, title: 'Too many requests' },
  'internal-error': { status: 500, title: 'Internal error' },
  'quote-unavailable': { status: 503, title: 'Quote unavailable' },
} as const;

export type ProblemSuffix = keyof typeof PROBLEMS;

export interface ProblemBody {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
  requestId: string;
  errors?: { field: string; message: string }[];
}

export const problem = (
  suffix: ProblemSuffix,
  instance: string,
  errors?: { field: string; message: string }[],
): ProblemBody => ({
  type: `${TYPE_BASE}${suffix}`,
  title: PROBLEMS[suffix].title,
  status: PROBLEMS[suffix].status,
  detail: `Detalhe técnico de ${suffix} que nunca aparece na interface.`,
  instance,
  requestId: '6f1c2d3e-0000-4000-8000-000000000000',
  ...(errors === undefined ? {} : { errors }),
});

export const validationFailed = (instance: string, field: string): ProblemBody =>
  problem('validation-failed', instance, [{ field, message: `Invalid ${field}` }]);
