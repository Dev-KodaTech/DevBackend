import { describe, expect, it } from 'vitest';
import type { StatementEntry } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import { latest, sortNewestFirst } from '../../../src/domain/statement-order';

const entry = (id: string, occurredAt: string): StatementEntry => ({
  id,
  type: 'DEPOSIT',
  amount: money(1000n),
  btcAmount: null,
  price: null,
  occurredAt: new Date(occurredAt),
});

/** Ordem da API: occurredAt ASC, id ASC (5 e 6 no mesmo instante). */
const API_ORDER = [
  entry('1', '2026-10-20T12:00:00.000Z'),
  entry('2', '2026-10-20T13:00:00.000Z'),
  entry('3', '2026-10-25T13:00:00.000Z'),
  entry('4', '2026-10-26T12:00:00.000Z'),
  entry('5', '2026-10-28T15:00:00.000Z'),
  entry('6', '2026-10-28T15:00:00.000Z'),
  entry('7', '2026-10-30T12:00:00.000Z'),
];

const ids = (entries: readonly StatementEntry[]) => entries.map(({ id }) => id);

describe('sortNewestFirst', () => {
  it('inverte a ordem da API preservando o desempate por id', () => {
    expect(ids(sortNewestFirst(API_ORDER))).toEqual(['7', '6', '5', '4', '3', '2', '1']);
  });

  it('não muta a entrada', () => {
    const input = [...API_ORDER];
    sortNewestFirst(input);
    expect(ids(input)).toEqual(ids(API_ORDER));
  });
});

describe('latest', () => {
  it('com 7 entradas devolve as 5 mais recentes', () => {
    expect(ids(latest(sortNewestFirst(API_ORDER), 5))).toEqual(['7', '6', '5', '4', '3']);
  });

  it('com 3 entradas devolve as 3', () => {
    expect(ids(latest(sortNewestFirst(API_ORDER.slice(0, 3)), 5))).toEqual(['3', '2', '1']);
  });

  it('lista vazia → vazia', () => {
    expect(latest([], 5)).toEqual([]);
  });

  it('não muta a entrada', () => {
    const input = sortNewestFirst(API_ORDER);
    latest(input, 5);
    expect(input).toHaveLength(7);
  });
});
