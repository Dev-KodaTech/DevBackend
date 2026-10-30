import type { Money } from '../money';

export interface HistoryPoint {
  readonly slotAt: Date;
  readonly buyPrice: Money;
  readonly sellPrice: Money;
}
