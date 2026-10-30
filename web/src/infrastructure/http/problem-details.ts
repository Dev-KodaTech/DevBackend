import type { ApiError } from '../../application/api-error';
import { err, ok, type Result } from '../../domain/result';
import { problemDetails, type ProblemDetails } from '../schemas';

type ContractViolation = Extract<ApiError, { kind: 'ContractViolation' }>;

export const parseProblem = (body: unknown): Result<ProblemDetails, ContractViolation> => {
  const parsed = problemDetails.safeParse(body);
  return parsed.success
    ? ok(parsed.data)
    : err({ kind: 'ContractViolation', reason: 'invalid-problem-details' });
};
