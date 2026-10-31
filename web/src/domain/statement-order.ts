import type { StatementEntry } from './models';

/** A API devolve `occurredAt ASC, id ASC`; o inverso preserva o desempate por `id`. */
export const sortNewestFirst = (entries: readonly StatementEntry[]): StatementEntry[] =>
  entries.toReversed();

/** As `count` primeiras de uma lista já ordenada da mais recente para a mais antiga. */
export const latest = (entries: readonly StatementEntry[], count: number): StatementEntry[] =>
  entries.slice(0, count);
