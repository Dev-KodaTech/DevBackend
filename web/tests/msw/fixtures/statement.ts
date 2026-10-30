import { uuid } from './ids';

// Ordem da API: occurredAt ASC, id ASC. Período padrão: últimos 90 dias.
export const statementDefault = {
  from: '2026-08-01',
  to: '2026-10-30',
  entries: [
    {
      id: uuid(300),
      type: 'DEPOSIT',
      amount: '1000.00',
      btcAmount: null,
      price: null,
      occurredAt: '2026-10-20T12:00:00.000Z',
    },
    {
      id: uuid(301),
      type: 'PURCHASE',
      amount: '500.00',
      btcAmount: '0.00157142',
      price: '318181.82',
      occurredAt: '2026-10-20T13:00:00.000Z',
    },
    {
      id: uuid(302),
      type: 'PURCHASE',
      amount: '240.00',
      btcAmount: '0.00085714',
      price: '353535.35',
      occurredAt: '2026-10-25T13:00:00.000Z',
    },
    {
      id: uuid(303),
      type: 'DEPOSIT',
      amount: '50.00',
      btcAmount: null,
      price: null,
      occurredAt: '2026-10-26T12:00:00.000Z',
    },
    {
      id: uuid(304),
      type: 'REDEMPTION',
      amount: '200.00',
      btcAmount: '0.00057143',
      price: '350000.00',
      occurredAt: '2026-10-28T15:00:00.000Z',
    },
    {
      id: uuid(305),
      type: 'REINVESTMENT',
      amount: '130.00',
      btcAmount: '0.00040857',
      price: '318181.82',
      occurredAt: '2026-10-28T15:00:00.000Z',
    },
    {
      id: uuid(306),
      type: 'DEPOSIT',
      amount: '70.00',
      btcAmount: null,
      price: null,
      occurredAt: '2026-10-30T12:00:00.000Z',
    },
  ],
};

export const statementEmpty = { from: '2026-08-01', to: '2026-10-30', entries: [] };

/** Resposta ao filtro `?from=2026-09-30`. */
export const statementFromSeptember = {
  ...statementDefault,
  from: '2026-09-30',
};
