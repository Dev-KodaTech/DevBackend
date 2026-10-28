import { z } from 'zod';

import { moneyString } from '../../../../shared/interface/http/schemas/money-string.js';

export const purchaseBody = z.object({ amount: moneyString });

export const purchaseResponse = z.object({
  investmentId: z.uuid(),
  amountInvested: z.string().meta({ example: '500.00' }),
  btcAmount: z.string().meta({ example: '0.00100000' }),
  price: z.string().meta({ example: '500000.00' }),
  purchasedAt: z.iso.datetime(),
  balance: z.string().meta({ example: '500.00' }),
});
