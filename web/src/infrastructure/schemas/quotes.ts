import { z } from 'zod';
import { instant, moneyString } from './primitives';

const SLOT_MS = 10 * 60 * 1000;

export const currentQuoteResponse = z.object({
  buyPrice: moneyString,
  sellPrice: moneyString,
  quotedAt: instant,
});

export const quoteHistoryResponse = z.object({
  points: z
    .array(
      z.object({
        slotAt: instant.refine((date) => date.getTime() % SLOT_MS === 0, {
          message: 'slotAt fora de múltiplo de 10 min',
        }),
        buyPrice: moneyString,
        sellPrice: moneyString,
      }),
    )
    .max(144),
});
