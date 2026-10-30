import type { CivilDate, Statement } from '../../domain/models';
import type { Result } from '../../domain/result';
import type { ApiError } from '../api-error';

export interface StatementFilter {
  readonly from?: CivilDate | undefined;
  readonly to?: CivilDate | undefined;
}

export interface StatementGateway {
  /** Parâmetros ausentes são omitidos (padrão da API: últimos 90 dias). */
  list(filter: StatementFilter): Promise<Result<Statement, ApiError>>;
}
