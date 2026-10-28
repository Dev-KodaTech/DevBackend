import { TZDate } from '@date-fns/tz';

import type { Clock } from '../../application/clock.js';
import { CivilDate } from '../../domain/civil-date.js';

const TIME_ZONE = 'America/Sao_Paulo';

export class SystemClock implements Clock {
  constructor(private readonly currentInstant: () => Date = () => new Date()) {}

  now(): Date {
    return this.currentInstant();
  }

  today(): CivilDate {
    const local = new TZDate(this.currentInstant(), TIME_ZONE);
    const result = CivilDate.fromParts(local.getFullYear(), local.getMonth() + 1, local.getDate());
    if (!result.isOk) throw new Error('Data civil inválida derivada do relógio');
    return result.value;
  }

  startOfDay(date: CivilDate): Date {
    return new Date(new TZDate(date.year, date.month - 1, date.day, TIME_ZONE).getTime());
  }
}
