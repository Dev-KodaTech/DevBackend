declare const civilDateBrand: unique symbol;

/** Data civil `YYYY-MM-DD` interpretada em America/Sao_Paulo, enviada à API sem conversão. */
export type CivilDate = string & { readonly [civilDateBrand]: true };

const CIVIL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Formato `YYYY-MM-DD` de uma data que existe no calendário (recusa `2026-02-31`). */
export const isValidCivilDate = (text: string): text is CivilDate => {
  const match = CIVIL_DATE.exec(text);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
};
