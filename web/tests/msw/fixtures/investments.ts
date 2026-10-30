import { uuid } from './ids';

const ID_A = uuid(200);
const ID_B = uuid(201);
const ID_C = uuid(202);

const investmentA = {
  id: ID_A,
  purchasedAt: '2026-10-20T13:00:00.000Z',
  amountInvested: '500.00',
  btcAmount: '0.00157142',
  purchasePrice: '318181.82',
  priceVariationPercent: '10.00',
  currentGrossValue: '550.00',
};

const investmentB = {
  id: ID_B,
  purchasedAt: '2026-10-25T13:00:00.000Z',
  amountInvested: '240.00',
  btcAmount: '0.00085714',
  purchasePrice: '353535.35',
  priceVariationPercent: '-1.00',
  currentGrossValue: '300.00',
};

const investmentC = {
  id: ID_C,
  purchasedAt: '2026-10-28T13:00:00.000Z',
  amountInvested: '100.00',
  btcAmount: '0.00028571',
  purchasePrice: '350000.00',
  priceVariationPercent: '0.00',
  currentGrossValue: '100.00',
};

const quote = { buyPrice: '350000.00', quotedAt: '2026-10-30T16:10:00.000Z' };

/** Posição padrão do Dashboard: investido R$ 500,00, bruto R$ 550,00 (+10,00%). */
export const positionDefault = { investments: [investmentA], quote };

/** A (20/10) e B (25/10), FIFO: totais R$ 740,00 / R$ 850,00 / +R$ 110,00. */
export const positionAB = { investments: [investmentA, investmentB], quote };

/** Uma variação de cada direção: +10,00% alta, −1,00% queda, 0,00% estável. */
export const positionAllDirections = {
  investments: [investmentA, investmentB, investmentC],
  quote,
};

export const positionEmpty = { investments: [], quote };

/** Resumo 1000,00 → 1012,34 (+1,23%, +R$ 12,34). */
export const positionGain = {
  investments: [{ ...investmentA, amountInvested: '1000.00', currentGrossValue: '1012.34' }],
  quote,
};

/** Resumo 1000,00 → 987,61 (−1,24%, −R$ 12,39). */
export const positionLoss = {
  investments: [{ ...investmentA, amountInvested: '1000.00', currentGrossValue: '987.61' }],
  quote,
};

/** Brutos somando R$ 700,00 com cotação de compra R$ 350.000,00 às 14:00 (Venda). */
export const positionForRedemption = {
  investments: [
    { ...investmentA, currentGrossValue: '400.00' },
    { ...investmentB, currentGrossValue: '300.00' },
  ],
  quote: { buyPrice: '350000.00', quotedAt: '2026-10-30T17:00:00.000Z' },
};

/** Compra de R$ 500,00 a R$ 500.000,00 com saldo de R$ 1.000,00. */
export const purchaseSuccess = {
  investmentId: uuid(210),
  amountInvested: '500.00',
  btcAmount: '0.00100000',
  price: '500000.00',
  purchasedAt: '2026-10-30T16:10:30.000Z',
  balance: '500.00',
};

/** Compra de R$ 500,00 a R$ 520.000,00. */
export const purchaseSuccessAt520k = {
  ...purchaseSuccess,
  btcAmount: '0.00096153',
  price: '520000.00',
  purchasedAt: '2026-10-30T16:11:30.000Z',
};

/** Resgate de R$ 100,00 com liquidação parcial (reinvestimento). */
export const redemptionWithReinvestment = {
  redemptionId: uuid(220),
  amountRedeemed: '100.00',
  btcSold: '0.00028572',
  price: '350000.00',
  occurredAt: '2026-10-30T17:00:30.000Z',
  balance: '280.00',
  closedInvestmentIds: [ID_A],
  reinvestment: {
    investmentId: uuid(221),
    btcAmount: '0.00128570',
    amountInvested: '409.09',
    price: '318181.82',
    purchasedAt: '2026-10-20T13:00:00.000Z',
  },
};

/** Resgate de R$ 100,00 sem liquidação parcial. */
export const redemptionWithoutReinvestment = {
  ...redemptionWithReinvestment,
  closedInvestmentIds: [],
  reinvestment: null,
};

export const dailyVolume = { date: '2026-10-30', btcBought: '0.00300000', btcSold: '0.00050000' };

export const dailyVolumeZero = {
  date: '2026-10-30',
  btcBought: '0.00000000',
  btcSold: '0.00000000',
};
