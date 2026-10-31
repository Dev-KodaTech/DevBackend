import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HistoryPoint } from '../../../src/domain/models';
import { money } from '../../../src/domain/money';
import {
  buildSlots,
  SLOT_MS,
  toChartPoints,
  toTableRows,
} from '../../../src/domain/quote-history-grid';

// Grade de 10 min do gráfico (data-model.md §8): sem relógio do cliente, sem interpolação.

const START = Date.parse('2026-10-29T16:20:00.000Z');

const pointAt = (index: number): HistoryPoint => ({
  slotAt: new Date(START + index * SLOT_MS),
  buyPrice: money(35_000_000n + BigInt(index) * 1_000n),
  sellPrice: money(50_000_000n + BigInt(index) * 1_000n),
});

const contiguous = (count: number): HistoryPoint[] =>
  Array.from({ length: count }, (_, i) => pointAt(i));

/** 140 pontos num intervalo de 144 slots: faltam os slots 100–103 (4 consecutivos). */
const withGap = (): HistoryPoint[] => contiguous(144).filter((_, i) => i < 100 || i > 103);

afterEach(() => {
  vi.useRealTimers();
});

describe('buildSlots', () => {
  it('144 pontos contíguos → 144 slots sem null', () => {
    const slots = buildSlots(contiguous(144));
    expect(slots).toHaveLength(144);
    expect(slots.every(({ point }) => point !== null)).toBe(true);
  });

  it('140 pontos com lacuna → 144 slots com 4 null consecutivos', () => {
    const slots = buildSlots(withGap());
    expect(slots).toHaveLength(144);
    const nullIndexes = slots.flatMap(({ point }, i) => (point === null ? [i] : []));
    expect(nullIndexes).toEqual([100, 101, 102, 103]);
    expect(slots[101]?.slotAt).toEqual(new Date(START + 101 * SLOT_MS));
  });

  it('1 ponto → 1 slot', () => {
    expect(buildSlots(contiguous(1))).toEqual([{ slotAt: pointAt(0).slotAt, point: pointAt(0) }]);
  });

  it('vazio → []', () => {
    expect(buildSlots([])).toEqual([]);
  });

  it('não cria slots fora do intervalo devolvido', () => {
    const slots = buildSlots(withGap());
    expect(slots[0]?.slotAt).toEqual(pointAt(0).slotAt);
    expect(slots.at(-1)?.slotAt).toEqual(pointAt(143).slotAt);
  });

  it('não usa o relógio do cliente', () => {
    vi.useFakeTimers({ now: new Date('2030-01-01T00:00:00.000Z') });
    const slots = buildSlots(contiguous(144));
    expect(slots[0]?.slotAt).toEqual(pointAt(0).slotAt);
    expect(slots).toHaveLength(144);
  });
});

describe('toChartPoints', () => {
  it('converte para number só buy/sell e mantém a origem exata', () => {
    const [first] = toChartPoints(buildSlots(contiguous(1)));
    expect(first).toEqual({
      t: pointAt(0).slotAt.getTime(),
      buy: 350_000,
      sell: 500_000,
      source: pointAt(0),
    });
  });

  it('slot vazio vira null em buy/sell e source (sem interpolação)', () => {
    const points = toChartPoints(buildSlots(withGap()));
    expect(points[100]).toEqual({
      t: START + 100 * SLOT_MS,
      buy: null,
      sell: null,
      source: null,
    });
    expect(points.filter(({ source }) => source === null)).toHaveLength(4);
  });
});

describe('toTableRows', () => {
  it('uma linha por ponto, sem lacuna quando contíguos', () => {
    const rows = toTableRows(contiguous(144));
    expect(rows).toHaveLength(144);
    expect(rows.every((row) => row.kind === 'point')).toBe(true);
  });

  it('linha de lacuna só entre vizinhos com Δ > 10 min', () => {
    const rows = toTableRows(withGap());
    expect(rows).toHaveLength(141);
    const gaps = rows.filter((row) => row.kind === 'gap');
    expect(gaps).toEqual([{ kind: 'gap', from: pointAt(99).slotAt, to: pointAt(104).slotAt }]);
    expect(rows[100]).toEqual(gaps[0]);
  });

  it('1 ponto → 1 linha; vazio → []', () => {
    expect(toTableRows(contiguous(1))).toEqual([{ kind: 'point', point: pointAt(0) }]);
    expect(toTableRows([])).toEqual([]);
  });
});
