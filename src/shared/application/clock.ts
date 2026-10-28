import type { CivilDate } from '../domain/civil-date.js';

export interface Clock {
  now(): Date;
  /** Data corrente em `America/Sao_Paulo`. */
  today(): CivilDate;
  /** Instante UTC do início do dia civil em `America/Sao_Paulo`. */
  startOfDay(date: CivilDate): Date;
}
