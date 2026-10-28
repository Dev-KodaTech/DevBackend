import type { Clock } from '../../../src/shared/application/clock.js';
import { CivilDate } from '../../../src/shared/domain/civil-date.js';

const MS_PER_MINUTE = 60_000;
/** America/Sao_Paulo sem horário de verão (UTC−03:00). */
const SAO_PAULO_OFFSET_MINUTES = -180;

/** Relógio fixo e ajustável; `today`/`startOfDay` usam um offset explícito (padrão UTC−03:00). */
export class FakeClock implements Clock {
  private current: Date;

  constructor(
    now: Date | string = '2026-10-27T13:00:00.000Z',
    private readonly utcOffsetMinutes = SAO_PAULO_OFFSET_MINUTES,
  ) {
    this.current = new Date(now);
  }

  now(): Date {
    return new Date(this.current);
  }

  set(now: Date | string): void {
    this.current = new Date(now);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }

  today(): CivilDate {
    const local = new Date(this.current.getTime() + this.utcOffsetMinutes * MS_PER_MINUTE);
    const result = CivilDate.fromParts(
      local.getUTCFullYear(),
      local.getUTCMonth() + 1,
      local.getUTCDate(),
    );
    if (!result.isOk) throw new Error('data civil inválida');
    return result.value;
  }

  startOfDay(date: CivilDate): Date {
    const midnight = Date.UTC(date.year, date.month - 1, date.day);
    return new Date(midnight - this.utcOffsetMinutes * MS_PER_MINUTE);
  }
}
