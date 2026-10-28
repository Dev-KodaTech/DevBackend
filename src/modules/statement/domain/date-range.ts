import { CivilDate } from '../../../shared/domain/civil-date.js';
import { invalidDateRange, type InvalidDateRange } from '../../../shared/domain/domain-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';

/** Intervalo padrão: 90 dias civis inclusivos. */
const DEFAULT_DAYS = 90;
const MAX_DAYS = 366;

/** Intervalo de datas civis inclusivo; invariantes: `start ≤ end` e no máximo 366 dias. */
export type DateRange = { readonly start: CivilDate; readonly end: CivilDate };

/**
 * Resolve as datas opcionais do extrato: sem datas → os últimos 90 dias até `today`; só `from` →
 * `[from, today]`; só `to` → `[to − 89, to]`.
 */
export function resolveStatementRange(
  from: CivilDate | undefined,
  to: CivilDate | undefined,
  today: CivilDate,
): Result<DateRange, InvalidDateRange> {
  const end = to ?? today;
  const start = from ?? end.addDays(-(DEFAULT_DAYS - 1));

  if (start.compare(end) > 0) return err(invalidDateRange());
  if (CivilDate.daysBetweenInclusive(start, end) > MAX_DAYS) return err(invalidDateRange());
  return ok({ start, end });
}
