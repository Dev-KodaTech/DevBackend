import { z } from 'zod';

const MONEY_PATTERN = /^(0|[1-9]\d{0,14})(\.\d{1,2})?$/;
const ZERO_PATTERN = /^0(\.0{1,2})?$/;

/** Valor em reais na entrada: decimal positivo com até 2 casas e até 15 dígitos inteiros. */
export const moneyString = z
  .string()
  .regex(MONEY_PATTERN, 'Must be a positive decimal with at most 2 decimal places')
  .refine((value) => !ZERO_PATTERN.test(value), 'Must be greater than zero')
  .meta({ example: '100.00' });
