// Erros possíveis de toda porta de API: os problem types da 001 + falhas de transporte e de
// contrato (data-model.md §11; mapeamento e mensagens em contracts/api-client.md).

export interface FieldError {
  readonly field: string;
  readonly message: string;
}

export type ApiError =
  | { readonly kind: 'ValidationFailed'; readonly fields: readonly FieldError[] }
  | { readonly kind: 'InvalidAmount' }
  | { readonly kind: 'InvalidDateRange' }
  | { readonly kind: 'InvalidCredentials' }
  | { readonly kind: 'Unauthenticated' }
  | { readonly kind: 'NotFound' }
  | { readonly kind: 'EmailAlreadyRegistered' }
  | { readonly kind: 'InsufficientBalance' }
  | { readonly kind: 'RedemptionExceedsAvailable' }
  | { readonly kind: 'RateLimited'; readonly retryAfterSeconds: number }
  | { readonly kind: 'QuoteUnavailable'; readonly retryAfterSeconds: number }
  | { readonly kind: 'InternalError' }
  | { readonly kind: 'NetworkError' }
  | { readonly kind: 'Timeout' }
  | { readonly kind: 'OutcomeUnknown' }
  | { readonly kind: 'ContractViolation'; readonly reason: string };

export type ApiErrorKind = ApiError['kind'];

export const API_ERROR_KINDS = [
  'ValidationFailed',
  'InvalidAmount',
  'InvalidDateRange',
  'InvalidCredentials',
  'Unauthenticated',
  'NotFound',
  'EmailAlreadyRegistered',
  'InsufficientBalance',
  'RedemptionExceedsAvailable',
  'RateLimited',
  'QuoteUnavailable',
  'InternalError',
  'NetworkError',
  'Timeout',
  'OutcomeUnknown',
  'ContractViolation',
] as const satisfies readonly ApiErrorKind[];

const RETRYABLE: ReadonlySet<ApiErrorKind> = new Set([
  'QuoteUnavailable',
  'InternalError',
  'NetworkError',
  'Timeout',
]);

/** Falhas transitórias que justificam uma nova tentativa automática de query. */
export const isRetryable = (error: ApiError): boolean => RETRYABLE.has(error.kind);
