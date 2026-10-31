import { z } from 'zod';
import type { StatementFilter } from '../../application/ports';
import { isValidCivilDate } from '../../domain/models';
import { formErrors } from '../i18n/messages';

/** Search params de `/extrato` sem as chaves vazias (a URL fica `/extrato` sem filtro). */
export const toSearch = (filter: StatementFilter): StatementFilter => ({
  ...(filter.from === undefined ? {} : { from: filter.from }),
  ...(filter.to === undefined ? {} : { to: filter.to }),
});

/** Vazio = sem filtro; o resto precisa ser uma data `YYYY-MM-DD` que existe no calendário. */
const civilDateText = z
  .string()
  .optional()
  .refine((text) => text === undefined || text === '' || isValidCivilDate(text), {
    message: formErrors.dateInvalid,
  });

/**
 * Só o formato é validado aqui: `from > to` e o limite de 366 dias são decisão da API
 * (FR-041). A saída não tem chaves `undefined`.
 */
export const statementFilterSchema = z
  .object({ from: civilDateText, to: civilDateText })
  .transform(({ from, to }): StatementFilter =>
    toSearch({
      from: from !== undefined && isValidCivilDate(from) ? from : undefined,
      to: to !== undefined && isValidCivilDate(to) ? to : undefined,
    }),
  );

export type StatementFilterValues = z.input<typeof statementFilterSchema>;
