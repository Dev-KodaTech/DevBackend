import type { ApiError, ApiErrorKind } from '../../src/application/api-error';

/** Um exemplo de cada kind, com os campos extras preenchidos. */
export const sampleError = (kind: ApiErrorKind): ApiError => {
  switch (kind) {
    case 'ValidationFailed':
      return { kind, fields: [{ field: 'email', message: 'Invalid email' }] };
    case 'RateLimited':
    case 'QuoteUnavailable':
      return { kind, retryAfterSeconds: 30 };
    case 'ContractViolation':
      return { kind, reason: 'schema-mismatch' };
    default:
      return { kind };
  }
};

/** Termos técnicos que nenhuma mensagem exibida pode conter (SC-005, FR-059). */
export const TECHNICAL_TERMS = [
  'type',
  'status',
  'requestId',
  'http',
  '/v1',
  'Bearer',
  'schema-mismatch',
] as const;
