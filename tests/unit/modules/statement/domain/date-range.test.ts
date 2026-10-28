import { describe, expect, it } from 'vitest';

import { resolveStatementRange } from '../../../../../src/modules/statement/domain/date-range.js';
import { CivilDate } from '../../../../../src/shared/domain/civil-date.js';
import { err } from '../../../../../src/shared/domain/result.js';

const date = (value: string): CivilDate => {
  const result = CivilDate.parse(value);
  if (!result.isOk) throw new Error(`data inválida: ${value}`);
  return result.value;
};

const TODAY = date('2026-10-27');

const resolved = (from?: string, to?: string) => {
  const result = resolveStatementRange(
    from === undefined ? undefined : date(from),
    to === undefined ? undefined : date(to),
    TODAY,
  );
  if (!result.isOk) throw new Error(`esperava ok: ${JSON.stringify(result.error)}`);
  return { start: result.value.start.toString(), end: result.value.end.toString() };
};

describe('resolveStatementRange', () => {
  it('sem datas → os últimos 90 dias civis até hoje', () => {
    expect(resolved()).toEqual({ start: '2026-07-30', end: '2026-10-27' });
  });

  it('só from → [from, hoje]', () => {
    expect(resolved('2026-09-27')).toEqual({ start: '2026-09-27', end: '2026-10-27' });
  });

  it('só to → [to − 89 dias, to]', () => {
    expect(resolved(undefined, '2026-03-31')).toEqual({ start: '2026-01-01', end: '2026-03-31' });
  });

  it('ambas → [from, to]', () => {
    expect(resolved('2026-01-01', '2026-01-31')).toEqual({
      start: '2026-01-01',
      end: '2026-01-31',
    });
  });

  it('from = to → um único dia', () => {
    expect(resolved('2026-10-27', '2026-10-27')).toEqual({
      start: '2026-10-27',
      end: '2026-10-27',
    });
  });

  it('início depois do fim → InvalidDateRange', () => {
    expect(resolveStatementRange(date('2026-10-27'), date('2026-01-01'), TODAY)).toEqual(
      err({ kind: 'InvalidDateRange' }),
    );
  });

  it('366 dias inclusivos é aceito', () => {
    expect(resolved('2025-10-27', '2026-10-27')).toEqual({
      start: '2025-10-27',
      end: '2026-10-27',
    });
  });

  it('367 dias inclusivos → InvalidDateRange', () => {
    expect(resolveStatementRange(date('2025-10-26'), date('2026-10-27'), TODAY)).toEqual(
      err({ kind: 'InvalidDateRange' }),
    );
  });

  it('só from muito antigo (> 366 dias até hoje) → InvalidDateRange', () => {
    expect(resolveStatementRange(date('2025-01-01'), undefined, TODAY)).toEqual(
      err({ kind: 'InvalidDateRange' }),
    );
  });

  it('from no futuro além de hoje → InvalidDateRange (início > fim)', () => {
    expect(resolveStatementRange(date('2026-10-28'), undefined, TODAY)).toEqual(
      err({ kind: 'InvalidDateRange' }),
    );
  });
});
