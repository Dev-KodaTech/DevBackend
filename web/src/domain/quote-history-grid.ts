import type { HistoryPoint } from './models';

// Grade de slots do gráfico de 24 h (data-model.md §8). Não usa o relógio do cliente, não
// interpola e não cria pontos fora do intervalo devolvido pela API.

export const SLOT_MS = 600_000;

export interface ChartSlot {
  readonly slotAt: Date;
  /** `null` = lacuna (sem registro neste slot). */
  readonly point: HistoryPoint | null;
}

/** Formato consumido pelo gráfico; `buy`/`sell` servem só para posicionar. */
export interface ChartPoint {
  readonly t: number;
  readonly buy: number | null;
  readonly sell: number | null;
  /** Valores exatos usados no tooltip. */
  readonly source: HistoryPoint | null;
}

export interface PointRow {
  readonly kind: 'point';
  readonly point: HistoryPoint;
}

export interface GapRow {
  readonly kind: 'gap';
  /** Último ponto antes da lacuna. */
  readonly from: Date;
  /** Primeiro ponto depois da lacuna. */
  readonly to: Date;
}

/** Todos os slots de 10 min entre o primeiro e o último ponto (lista ascendente). */
export const buildSlots = (points: readonly HistoryPoint[]): ChartSlot[] => {
  const first = points.at(0);
  const last = points.at(-1);
  if (first === undefined || last === undefined) return [];
  const byTime = new Map(points.map((point) => [point.slotAt.getTime(), point] as const));
  const slots: ChartSlot[] = [];
  for (let t = first.slotAt.getTime(); t <= last.slotAt.getTime(); t += SLOT_MS) {
    slots.push({ slotAt: new Date(t), point: byTime.get(t) ?? null });
  }
  return slots;
};

// Number só para posicionar no eixo; nenhum valor exibido sai daqui.
const toAxis = (cents: bigint): number => Number(cents) / 100;

export const toChartPoints = (slots: readonly ChartSlot[]): ChartPoint[] =>
  slots.map(({ slotAt, point }) => ({
    t: slotAt.getTime(),
    buy: point === null ? null : toAxis(point.buyPrice.cents),
    sell: point === null ? null : toAxis(point.sellPrice.cents),
    source: point,
  }));

/** Uma linha por ponto e uma linha de lacuna entre vizinhos com Δ > 10 min. */
export const toTableRows = (points: readonly HistoryPoint[]): (PointRow | GapRow)[] =>
  points.flatMap((point, i): (PointRow | GapRow)[] => {
    const previous = points[i - 1];
    const row: PointRow = { kind: 'point', point };
    if (previous === undefined || point.slotAt.getTime() - previous.slotAt.getTime() <= SLOT_MS) {
      return [row];
    }
    return [{ kind: 'gap', from: previous.slotAt, to: point.slotAt }, row];
  });
