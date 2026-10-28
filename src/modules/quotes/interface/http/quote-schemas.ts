import { z } from 'zod';

export const currentQuoteResponse = z.object({
  buyPrice: z.string().meta({
    example: '432868.00',
    description: 'Cotação de compra: a plataforma compra do cliente (resgate e posição).',
  }),
  sellPrice: z.string().meta({
    example: '432869.00',
    description: 'Cotação de venda: a plataforma vende ao cliente (compra).',
  }),
  quotedAt: z.iso.datetime(),
});

export const quoteHistoryResponse = z.object({
  points: z
    .array(
      z.object({
        slotAt: z.iso.datetime().meta({ example: '2026-10-26T13:20:00.000Z' }),
        buyPrice: z.string().meta({ example: '430100.00' }),
        sellPrice: z.string().meta({ example: '430101.00' }),
      }),
    )
    .max(144)
    .meta({
      description: 'Últimas 24 h em ordem ascendente; slots de 10 min sem registro são omitidos.',
    }),
});
