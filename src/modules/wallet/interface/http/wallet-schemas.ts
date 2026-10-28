import { z } from 'zod';

import { moneyString } from '../../../../shared/interface/http/schemas/money-string.js';

export const depositBody = z.object({ amount: moneyString });

export const depositResponse = z.object({
  id: z.uuid(),
  amount: z.string().meta({ example: '100.00' }),
  balance: z.string().meta({ example: '150.00' }),
  occurredAt: z.iso.datetime(),
});

export const balanceResponse = z.object({
  balance: z.string().meta({ example: '150.00' }),
});
