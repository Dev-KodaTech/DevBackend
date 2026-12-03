import { isValidCivilDate, type CivilDate } from './models';

// Atalhos de período do Extrato. A API usa como padrão os últimos 90 dias contando hoje
// (ex.: 04/09 a 02/12), então "N dias" = de hoje − (N − 1) até hoje, em America/Sao_Paulo.

const civilDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const asCivilDate = (text: string): CivilDate => {
  if (!isValidCivilDate(text)) throw new Error(`data civil inválida: ${text}`);
  return text;
};

/** Data civil de um instante em America/Sao_Paulo. */
export const civilDateOf = (instant: Date): CivilDate =>
  asCivilDate(civilDateFormat.format(instant));

/** `date` deslocada `days` dias no calendário (negativo = para trás). */
export const addDays = (date: CivilDate, days: number): CivilDate => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return asCivilDate(shifted.toISOString().slice(0, 10));
};

export interface PeriodRange {
  readonly from: CivilDate;
  readonly to: CivilDate;
}

/** Os últimos `days` dias terminando em `today`, inclusive. */
export const lastDays = (today: CivilDate, days: number): PeriodRange => ({
  from: addDays(today, -(days - 1)),
  to: today,
});
