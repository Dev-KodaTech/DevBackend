import { z } from 'zod';

/** Quantidade de BTC na resposta, sempre com 8 casas. */
export const btcString = z
  .string()
  .regex(/^\d+\.\d{8}$/)
  .meta({ example: '0.00100000' });

/** Preço de 1 BTC em reais na resposta, sempre com 2 casas. */
export const priceString = z
  .string()
  .regex(/^\d+\.\d{2}$/)
  .meta({ example: '432868.00' });
