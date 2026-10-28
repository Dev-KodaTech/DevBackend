import { describe, expect, it } from 'vitest';

import { CivilDate } from '../../../../src/shared/domain/civil-date.js';

const date = (value: string): CivilDate => {
  const result = CivilDate.parse(value);
  if (!result.isOk) throw new Error(`esperava ok para "${value}"`);
  return result.value;
};

describe('CivilDate', () => {
  it('parse aceita YYYY-MM-DD válido', () => {
    const parsed = date('2026-10-27');

    expect(parsed.year).toBe(2026);
    expect(parsed.month).toBe(10);
    expect(parsed.day).toBe(27);
    expect(parsed.toString()).toBe('2026-10-27');
  });

  it.each(['2026-13-01', '2026-02-30', '27/10/2026', '2026-1-01', '2026-00-10', '2027-02-29', ''])(
    'parse rejeita "%s" com InvalidDateRange',
    (input) => {
      const result = CivilDate.parse(input);

      expect(result.isOk).toBe(false);
      if (!result.isOk) expect(result.error).toEqual({ kind: 'InvalidDateRange' });
    },
  );

  it('parse aceita 29 de fevereiro em ano bissexto', () => {
    expect(date('2028-02-29').toString()).toBe('2028-02-29');
  });

  it('addDays desloca a data civil', () => {
    expect(date('2026-10-27').addDays(-89).toString()).toBe('2026-07-30');
    expect(date('2026-12-31').addDays(1).toString()).toBe('2027-01-01');
    expect(date('2028-02-28').addDays(1).toString()).toBe('2028-02-29');
  });

  it('daysBetweenInclusive conta os dois extremos', () => {
    expect(CivilDate.daysBetweenInclusive(date('2026-10-27'), date('2026-10-27'))).toBe(1);
    expect(CivilDate.daysBetweenInclusive(date('2026-07-30'), date('2026-10-27'))).toBe(90);
    expect(CivilDate.daysBetweenInclusive(date('2028-01-01'), date('2028-12-31'))).toBe(366);
    expect(CivilDate.daysBetweenInclusive(date('2027-01-01'), date('2027-12-31'))).toBe(365);
  });

  it('compare ordena as datas', () => {
    expect(date('2026-10-27').compare(date('2026-10-28'))).toBe(-1);
    expect(date('2026-10-27').compare(date('2026-10-27'))).toBe(0);
    expect(date('2026-10-28').compare(date('2026-10-27'))).toBe(1);
  });

  it('toString usa zeros à esquerda', () => {
    expect(date('0999-01-05').toString()).toBe('0999-01-05');
  });
});
