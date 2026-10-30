import { describe, expect, it } from 'vitest';
import type { ApiError } from '../../../src/application/api-error';
import { mapProblemToApiError } from '../../../src/infrastructure/http/api-error-mapper';
import { parseProblem } from '../../../src/infrastructure/http/problem-details';
import type { ProblemDetails } from '../../../src/infrastructure/schemas';

const problemOf = (suffix: string, status: number, extra: Partial<ProblemDetails> = {}) => ({
  type: `https://bitcoin-invest.example/problems/${suffix}`,
  title: 'Título',
  status,
  detail: 'Detalhe técnico que nunca pode chegar à tela',
  instance: '/v1/x',
  requestId: 'req-123',
  ...extra,
});

const noHeaders = new Headers();

describe('mapProblemToApiError', () => {
  it.each<[string, number, ApiError]>([
    ['invalid-amount', 400, { kind: 'InvalidAmount' }],
    ['invalid-date-range', 400, { kind: 'InvalidDateRange' }],
    ['invalid-credentials', 401, { kind: 'InvalidCredentials' }],
    ['unauthenticated', 401, { kind: 'Unauthenticated' }],
    ['not-found', 404, { kind: 'NotFound' }],
    ['email-already-registered', 409, { kind: 'EmailAlreadyRegistered' }],
    ['insufficient-balance', 422, { kind: 'InsufficientBalance' }],
    ['redemption-exceeds-available', 422, { kind: 'RedemptionExceedsAvailable' }],
    ['internal-error', 500, { kind: 'InternalError' }],
  ])('%s → %o', (suffix, status, expected) => {
    expect(mapProblemToApiError(problemOf(suffix, status), noHeaders)).toEqual(expected);
  });

  it('mapeia pelo sufixo do type, não pelo status', () => {
    expect(mapProblemToApiError(problemOf('unauthenticated', 400), noHeaders)).toEqual({
      kind: 'Unauthenticated',
    });
  });

  it('validation-failed carrega errors[] em fields', () => {
    const problem = problemOf('validation-failed', 400, {
      errors: [{ field: 'email', message: 'Invalid email' }],
    });
    expect(mapProblemToApiError(problem, noHeaders)).toEqual({
      kind: 'ValidationFailed',
      fields: [{ field: 'email', message: 'Invalid email' }],
    });
  });

  it('validation-failed sem errors[] devolve fields vazio', () => {
    expect(mapProblemToApiError(problemOf('validation-failed', 400), noHeaders)).toEqual({
      kind: 'ValidationFailed',
      fields: [],
    });
  });

  it('lê Retry-After para RateLimited (padrão 60)', () => {
    const problem = problemOf('rate-limited', 429);
    expect(mapProblemToApiError(problem, new Headers({ 'Retry-After': '17' }))).toEqual({
      kind: 'RateLimited',
      retryAfterSeconds: 17,
    });
    expect(mapProblemToApiError(problem, noHeaders)).toEqual({
      kind: 'RateLimited',
      retryAfterSeconds: 60,
    });
    expect(mapProblemToApiError(problem, new Headers({ 'Retry-After': 'abc' }))).toEqual({
      kind: 'RateLimited',
      retryAfterSeconds: 60,
    });
  });

  it('lê Retry-After para QuoteUnavailable (padrão 10)', () => {
    const problem = problemOf('quote-unavailable', 503);
    expect(mapProblemToApiError(problem, new Headers({ 'Retry-After': '5' }))).toEqual({
      kind: 'QuoteUnavailable',
      retryAfterSeconds: 5,
    });
    expect(mapProblemToApiError(problem, noHeaders)).toEqual({
      kind: 'QuoteUnavailable',
      retryAfterSeconds: 10,
    });
  });

  it('about:blank → ContractViolation', () => {
    const problem = { ...problemOf('x', 415), type: 'about:blank' };
    expect(mapProblemToApiError(problem, noHeaders).kind).toBe('ContractViolation');
  });

  it('sufixo desconhecido → ContractViolation', () => {
    expect(mapProblemToApiError(problemOf('payment-required', 402), noHeaders).kind).toBe(
      'ContractViolation',
    );
  });

  it('nenhum ApiError contém detail, requestId ou token', () => {
    const suffixes = [
      'validation-failed',
      'invalid-amount',
      'unauthenticated',
      'rate-limited',
      'quote-unavailable',
      'internal-error',
      'desconhecido',
    ];
    for (const suffix of suffixes) {
      const serialized = JSON.stringify(
        mapProblemToApiError(problemOf(suffix, 400), new Headers({ Authorization: 'Bearer tkn' })),
      );
      expect(serialized).not.toContain('Detalhe técnico');
      expect(serialized).not.toContain('req-123');
      expect(serialized).not.toContain('tkn');
    }
  });
});

describe('parseProblem', () => {
  it('aceita um corpo problem+json válido', () => {
    const result = parseProblem(problemOf('internal-error', 500));
    expect(result.isOk).toBe(true);
  });

  it('recusa corpo fora do formato com ContractViolation', () => {
    const result = parseProblem({ message: 'oops' });
    expect(result.isOk ? null : result.error.kind).toBe('ContractViolation');
  });
});
