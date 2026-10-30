import { z } from 'zod';
import { btcString, civilDate, instant, moneyString, percentString } from './primitives';

export const purchaseResponse = z.object({
  investmentId: z.string(),
  amountInvested: moneyString,
  btcAmount: btcString,
  price: moneyString,
  purchasedAt: instant,
  balance: moneyString,
});

const reinvestment = z.object({
  investmentId: z.string(),
  btcAmount: btcString,
  amountInvested: moneyString,
  price: moneyString,
  purchasedAt: instant,
});

export const redemptionResponse = z.object({
  redemptionId: z.string(),
  amountRedeemed: moneyString,
  btcSold: btcString,
  price: moneyString,
  occurredAt: instant,
  balance: moneyString,
  closedInvestmentIds: z.array(z.string()),
  reinvestment: reinvestment.nullable(),
});

export const positionsResponse = z.object({
  investments: z.array(
    z.object({
      id: z.string(),
      purchasedAt: instant,
      amountInvested: moneyString,
      btcAmount: btcString,
      purchasePrice: moneyString,
      priceVariationPercent: percentString,
      currentGrossValue: moneyString,
    }),
  ),
  quote: z.object({ buyPrice: moneyString, quotedAt: instant }),
});

export const dailyVolumeResponse = z.object({
  date: civilDate,
  btcBought: btcString,
  btcSold: btcString,
});
