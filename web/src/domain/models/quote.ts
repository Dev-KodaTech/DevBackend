import type { Money } from '../money';

export interface Quote {
  readonly buyPrice: Money;
  readonly sellPrice: Money;
  readonly quotedAt: Date;
}
