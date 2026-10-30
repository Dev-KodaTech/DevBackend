import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  balanceResponse,
  btcString,
  civilDate,
  currentQuoteResponse,
  dailyVolumeResponse,
  depositResponse,
  instant,
  loginResponse,
  moneyString,
  percentString,
  positionsResponse,
  problemDetails,
  purchaseResponse,
  quoteHistoryResponse,
  redemptionResponse,
  registerResponse,
  statementResponse,
} from '../../../src/infrastructure/schemas';

describe('primitivos', () => {
  it('moneyString → Money', () => {
    expect(moneyString.parse('1234.56')).toEqual({ cents: 123456n });
    expect(moneyString.safeParse('1234.5').success).toBe(false);
    expect(moneyString.safeParse('-1.00').success).toBe(false);
  });

  it('btcString exige 8 casas', () => {
    expect(btcString.parse('0.00100000')).toEqual({ satoshis: 100000n });
    expect(btcString.safeParse('0.0010000').success).toBe(false);
    expect(btcString.safeParse('0.001000000').success).toBe(false);
  });

  it('percentString com sinal opcional e 2 casas', () => {
    expect(percentString.parse('-1.00')).toBe('-1.00');
    expect(percentString.parse('25.00')).toBe('25.00');
    expect(percentString.safeParse('+1.00').success).toBe(false);
    expect(percentString.safeParse('1.0').success).toBe(false);
  });

  it('instant → Date', () => {
    expect(instant.parse('2026-10-27T13:20:00.000Z')).toEqual(new Date('2026-10-27T13:20:00Z'));
    expect(instant.safeParse('2026-10-27').success).toBe(false);
  });

  it('civilDate', () => {
    expect(civilDate.parse('2026-10-27')).toBe('2026-10-27');
    expect(civilDate.safeParse('2026-02-31').success).toBe(false);
    expect(civilDate.safeParse('27/10/2026').success).toBe(false);
  });
});

// Exemplos de sucesso de specs/001-bitcoin-investment-api/contracts/http-api.md (ids completos).
const ID = '0192f0c4-0000-7000-8000-000000000001';

const EXAMPLES: [string, z.ZodType, Record<string, unknown>][] = [
  [
    'registerResponse',
    registerResponse,
    { id: ID, name: 'Ana Souza', email: 'ana@example.com', createdAt: '2026-10-27T13:00:00.000Z' },
  ],
  ['loginResponse', loginResponse, { accessToken: 'eyJ...', tokenType: 'Bearer', expiresIn: 3600 }],
  [
    'depositResponse',
    depositResponse,
    { id: ID, amount: '100.00', balance: '150.00', occurredAt: '2026-10-27T13:05:00.000Z' },
  ],
  ['balanceResponse', balanceResponse, { balance: '150.00' }],
  [
    'currentQuoteResponse',
    currentQuoteResponse,
    { buyPrice: '432868.00', sellPrice: '432869.00', quotedAt: '2026-10-27T13:09:16.000Z' },
  ],
  [
    'quoteHistoryResponse',
    quoteHistoryResponse,
    {
      points: [
        { slotAt: '2026-10-26T13:20:00.000Z', buyPrice: '430100.00', sellPrice: '430101.00' },
        { slotAt: '2026-10-26T13:30:00.000Z', buyPrice: '430250.00', sellPrice: '430251.00' },
      ],
    },
  ],
  [
    'purchaseResponse',
    purchaseResponse,
    {
      investmentId: ID,
      amountInvested: '500.00',
      btcAmount: '0.00100000',
      price: '500000.00',
      purchasedAt: '2026-10-27T13:10:00.000Z',
      balance: '500.00',
    },
  ],
  [
    'redemptionResponse',
    redemptionResponse,
    {
      redemptionId: ID,
      amountRedeemed: '200.00',
      btcSold: '0.00040000',
      price: '500000.00',
      occurredAt: '2026-10-27T13:15:00.000Z',
      balance: '800.00',
      closedInvestmentIds: [ID],
      reinvestment: {
        investmentId: ID,
        btcAmount: '0.00060000',
        amountInvested: '240.00',
        price: '400000.00',
        purchasedAt: '2026-10-20T10:00:00.000Z',
      },
    },
  ],
  [
    'positionsResponse',
    positionsResponse,
    {
      investments: [
        {
          id: ID,
          purchasedAt: '2026-10-20T10:00:00.000Z',
          amountInvested: '240.00',
          btcAmount: '0.00060000',
          purchasePrice: '400000.00',
          priceVariationPercent: '25.00',
          currentGrossValue: '300.00',
        },
      ],
      quote: { buyPrice: '500000.00', quotedAt: '2026-10-27T13:15:00.000Z' },
    },
  ],
  [
    'dailyVolumeResponse',
    dailyVolumeResponse,
    { date: '2026-10-27', btcBought: '0.00300000', btcSold: '0.00050000' },
  ],
  [
    'statementResponse',
    statementResponse,
    {
      from: '2026-07-30',
      to: '2026-10-27',
      entries: [
        {
          id: ID,
          type: 'DEPOSIT',
          amount: '1000.00',
          btcAmount: null,
          price: null,
          occurredAt: '2026-10-20T09:00:00.000Z',
        },
        {
          id: ID,
          type: 'PURCHASE',
          amount: '400.00',
          btcAmount: '0.00100000',
          price: '400000.00',
          occurredAt: '2026-10-20T10:00:00.000Z',
        },
      ],
    },
  ],
];

describe.each(EXAMPLES)('%s', (_name, schema, example) => {
  it('aceita o exemplo de sucesso do contrato', () => {
    expect(schema.safeParse(example).success).toBe(true);
  });

  it.each(Object.keys(example))('recusa o exemplo sem o campo %s', (field) => {
    const incomplete = Object.fromEntries(Object.entries(example).filter(([key]) => key !== field));
    expect(schema.safeParse(incomplete).success).toBe(false);
  });
});

describe('regras específicas', () => {
  it('loginResponse exige tokenType "Bearer"', () => {
    expect(
      loginResponse.safeParse({ accessToken: 'x', tokenType: 'Basic', expiresIn: 3600 }).success,
    ).toBe(false);
  });

  it('quoteHistoryResponse recusa slotAt fora de múltiplo de 10 min', () => {
    const result = quoteHistoryResponse.safeParse({
      points: [{ slotAt: '2026-10-26T13:25:00.000Z', buyPrice: '1.00', sellPrice: '1.00' }],
    });
    expect(result.success).toBe(false);
  });

  it('quoteHistoryResponse aceita lista vazia', () => {
    expect(quoteHistoryResponse.parse({ points: [] })).toEqual({ points: [] });
  });

  it('redemptionResponse aceita reinvestment null', () => {
    const result = redemptionResponse.safeParse({
      redemptionId: ID,
      amountRedeemed: '200.00',
      btcSold: '0.00040000',
      price: '500000.00',
      occurredAt: '2026-10-27T13:15:00.000Z',
      balance: '800.00',
      closedInvestmentIds: [],
      reinvestment: null,
    });
    expect(result.success && result.data.reinvestment).toBeNull();
  });

  it('statementResponse recusa type desconhecido', () => {
    const result = statementResponse.safeParse({
      from: '2026-07-30',
      to: '2026-10-27',
      entries: [
        {
          id: ID,
          type: 'WITHDRAWAL',
          amount: '1.00',
          btcAmount: null,
          price: null,
          occurredAt: '2026-10-20T09:00:00.000Z',
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('problemDetails preserva campos extras (.loose())', () => {
    const problem = problemDetails.parse({
      type: 'https://bitcoin-invest.example/problems/insufficient-balance',
      title: 'Insufficient balance',
      status: 422,
      instance: '/v1/purchases',
      requestId: 'abc',
      extra: 1,
    });
    expect(problem).toMatchObject({ extra: 1 });
  });
});
