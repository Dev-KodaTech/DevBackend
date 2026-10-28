import type { DomainError } from '../domain/domain-error.js';

export type FieldError = { readonly field: string; readonly message: string };

export type ValidationFailed = {
  readonly kind: 'ValidationFailed';
  readonly errors: readonly FieldError[];
};
export type EmailAlreadyRegistered = { readonly kind: 'EmailAlreadyRegistered' };
export type InvalidCredentials = { readonly kind: 'InvalidCredentials' };
export type Unauthenticated = { readonly kind: 'Unauthenticated' };
export type NotFound = { readonly kind: 'NotFound' };
export type QuoteUnavailable = { readonly kind: 'QuoteUnavailable' };
export type RateLimited = { readonly kind: 'RateLimited'; readonly retryAfterSeconds: number };
export type PersistenceFailure = { readonly kind: 'PersistenceFailure' };
/** `cause` serve apenas para log; nunca é exposto na resposta. */
export type Unexpected = { readonly kind: 'Unexpected'; readonly cause?: unknown };

export type AppError =
  | DomainError
  | ValidationFailed
  | EmailAlreadyRegistered
  | InvalidCredentials
  | Unauthenticated
  | NotFound
  | QuoteUnavailable
  | RateLimited
  | PersistenceFailure
  | Unexpected;

export const validationFailed = (errors: readonly FieldError[]): ValidationFailed => ({
  kind: 'ValidationFailed',
  errors,
});
export const emailAlreadyRegistered = (): EmailAlreadyRegistered => ({
  kind: 'EmailAlreadyRegistered',
});
export const invalidCredentials = (): InvalidCredentials => ({ kind: 'InvalidCredentials' });
export const unauthenticated = (): Unauthenticated => ({ kind: 'Unauthenticated' });
export const notFound = (): NotFound => ({ kind: 'NotFound' });
export const quoteUnavailable = (): QuoteUnavailable => ({ kind: 'QuoteUnavailable' });
export const rateLimited = (retryAfterSeconds: number): RateLimited => ({
  kind: 'RateLimited',
  retryAfterSeconds,
});
export const persistenceFailure = (): PersistenceFailure => ({ kind: 'PersistenceFailure' });
export const unexpected = (cause?: unknown): Unexpected =>
  cause === undefined ? { kind: 'Unexpected' } : { kind: 'Unexpected', cause };
