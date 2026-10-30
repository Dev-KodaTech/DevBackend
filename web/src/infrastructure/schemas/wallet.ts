import { z } from 'zod';
import { instant, moneyString } from './primitives';

export const balanceResponse = z.object({ balance: moneyString });

export const depositResponse = z.object({
  id: z.string(),
  amount: moneyString,
  balance: moneyString,
  occurredAt: instant,
});
