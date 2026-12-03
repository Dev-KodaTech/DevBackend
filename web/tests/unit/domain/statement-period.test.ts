import { describe, expect, it } from 'vitest';
import type { CivilDate } from '../../../src/domain/models';
import { addDays, civilDateOf, lastDays } from '../../../src/domain/statement-period';

const day = (text: string) => text as CivilDate;

describe('civilDateOf', () => {
  it('usa o dia de São Paulo, não o UTC (02:30 UTC de 03/12 ainda é 02/12 em BRT)', () => {
    expect(civilDateOf(new Date('2026-12-03T02:30:00.000Z'))).toBe('2026-12-02');
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-02', -89, '2026-09-04'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2028-03-01', -1, '2028-02-29'],
    ['2026-12-31', 1, '2027-01-01'],
  ])('%s %+d → %s', (date, days, expected) => {
    expect(addDays(day(date), days)).toBe(expected);
  });
});

describe('lastDays', () => {
  it('90 dias até 02/12/2026 → 04/09/2026 a 02/12/2026 (igual ao padrão da API)', () => {
    expect(lastDays(day('2026-12-02'), 90)).toEqual({ from: '2026-09-04', to: '2026-12-02' });
  });

  it('7 dias até 02/12/2026 → 26/11/2026 a 02/12/2026', () => {
    expect(lastDays(day('2026-12-02'), 7)).toEqual({ from: '2026-11-26', to: '2026-12-02' });
  });
});
