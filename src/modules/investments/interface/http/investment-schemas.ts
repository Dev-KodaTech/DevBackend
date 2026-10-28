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

export const positionsResponse = z.object({
  investments: z.array(
    z.object({
      id: z.uuid(),
      purchasedAt: z.iso.datetime(),
      amountInvested: z.string().meta({ example: '240.00' }),
      btcAmount: z.string().meta({ example: '0.00060000' }),
      purchasePrice: z.string().meta({ example: '400000.00' }),
      priceVariationPercent: z.string().meta({
        example: '25.00',
        description: 'Variação da cotação de compra atual sobre a cotação da compra, em %.',
      }),
      currentGrossValue: z.string().meta({
        example: '300.00',
        description: 'Valor bruto pela cotação de compra atual.',
      }),
    }),
  ),
  quote: z.object({
    buyPrice: z.string().meta({ example: '500000.00' }),
    quotedAt: z.iso.datetime(),
  }),
});
