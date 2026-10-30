import type { ApiError } from '../../application/api-error';
import type { Result } from '../../domain/result';

/**
 * Em POST financeiro, falha de rede ou timeout depois do envio não diz se a API processou a
 * operação: o cliente nunca reenvia e orienta a conferir saldo e extrato (FR-052).
 */
export const asFinancialOutcome = <T>(result: Result<T, ApiError>): Result<T, ApiError> =>
  !result.isOk && (result.error.kind === 'NetworkError' || result.error.kind === 'Timeout')
    ? { isOk: false, error: { kind: 'OutcomeUnknown' } }
    : result;
