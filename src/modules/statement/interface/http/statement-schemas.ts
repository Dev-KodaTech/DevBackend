import { z } from 'zod';

import { dateParam } from '../../../../shared/interface/http/schemas/date-param.js';

export const statementQuery = z.object({ from: dateParam, to: dateParam });

export const statementResponse = z.object({
  from: z.iso.date().meta({ example: '2026-07-30' }),
  to: z.iso.date().meta({ example: '2026-10-27' }),
  entries: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum(['DEPOSIT', 'PURCHASE', 'REDEMPTION', 'REINVESTMENT']),
      amount: z.string().meta({ example: '400.00' }),
      btcAmount: z
        .string()
        .nullable()
        .meta({ example: '0.00100000', description: '`null` em `DEPOSIT`.' }),
      price: z
        .string()
        .nullable()
        .meta({ example: '400000.00', description: 'Cotação usada; `null` em `DEPOSIT`.' }),
      occurredAt: z.iso.datetime(),
    }),
  ),
});
