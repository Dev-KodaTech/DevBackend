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
