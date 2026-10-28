import { describe, expect, it } from 'vitest';

import { CivilDate } from '../../../../../src/shared/domain/civil-date.js';
import { SystemClock } from '../../../../../src/shared/infrastructure/clock/system-clock.js';

const date = (value: string): CivilDate => {
  const result = CivilDate.parse(value);
  if (!result.isOk) throw new Error('data inválida');
  return result.value;
};

describe('SystemClock', () => {
  const clock = new SystemClock(() => new Date('2026-10-28T02:30:00Z'));

  it('now devolve o instante atual', () => {
    expect(clock.now().toISOString()).toBe('2026-10-28T02:30:00.000Z');
    expect(Math.abs(new SystemClock().now().getTime() - Date.now())).toBeLessThan(1000);
  });

  it('today usa a data civil de America/Sao_Paulo', () => {
    expect(clock.today().toString()).toBe('2026-10-27');
  });

  it('startOfDay devolve o instante UTC da meia-noite em America/Sao_Paulo', () => {
    expect(clock.startOfDay(date('2026-10-27')).toISOString()).toBe('2026-10-27T03:00:00.000Z');
    expect(clock.startOfDay(date('2026-01-01')).toISOString()).toBe('2026-01-01T03:00:00.000Z');
  });
});
