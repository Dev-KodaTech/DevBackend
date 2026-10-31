import { describe, expect, it } from 'vitest';
import {
  statementFilterSchema,
  toSearch,
} from '../../../../src/interface/forms/statement-filter-schema';

const INVALID_DATE = 'Informe uma data válida (dd/mm/aaaa)';

const errorOf = (input: { from?: string; to?: string }, field: 'from' | 'to') => {
  const result = statementFilterSchema.safeParse(input);
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === field)?.message;
};

describe('statementFilterSchema', () => {
  it('from e to opcionais: ausentes ou vazios viram filtro sem chaves', () => {
    expect(statementFilterSchema.parse({})).toStrictEqual({});
    expect(statementFilterSchema.parse({ from: '', to: '' })).toStrictEqual({});
  });

  it('só from ou só to: a saída tem apenas a chave informada', () => {
    expect(statementFilterSchema.parse({ from: '2026-09-30', to: '' })).toStrictEqual({
      from: '2026-09-30',
    });
    expect(statementFilterSchema.parse({ to: '2026-10-15' })).toStrictEqual({
      to: '2026-10-15',
    });
  });

  it.each(['2026-02-31', '2026-13-01', '31/02/2026', '2026-10-1', '30/09/aaaa'])(
    '"%s" recusada com a mensagem de formato',
    (text) => {
      expect(errorOf({ from: text }, 'from')).toBe(INVALID_DATE);
      expect(errorOf({ to: text }, 'to')).toBe(INVALID_DATE);
    },
  );

  it('não valida intervalo: from depois de to passa no cliente (decisão da API)', () => {
    expect(statementFilterSchema.parse({ from: '2026-10-30', to: '2026-01-01' })).toStrictEqual({
      from: '2026-10-30',
      to: '2026-01-01',
    });
  });
});

describe('toSearch', () => {
  it('omite chaves vazias', () => {
    expect(toSearch({})).toStrictEqual({});
    expect(toSearch(statementFilterSchema.parse({ from: '2026-09-30', to: '' }))).toStrictEqual({
      from: '2026-09-30',
    });
  });
});
