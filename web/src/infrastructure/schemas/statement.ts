import { z } from 'zod';
import { STATEMENT_ENTRY_TYPES } from '../../domain/models';
import { btcString, civilDate, instant, moneyString } from './primitives';

export const statementResponse = z.object({
  from: civilDate,
  to: civilDate,
  entries: z.array(
    z.object({
      id: z.string(),
      type: z.enum(STATEMENT_ENTRY_TYPES),
      amount: moneyString,
      btcAmount: btcString.nullable(),
      price: moneyString.nullable(),
      occurredAt: instant,
    }),
  ),
});
