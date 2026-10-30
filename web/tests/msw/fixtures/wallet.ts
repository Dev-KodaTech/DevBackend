import { uuid } from './ids';

export const balanceZero = { balance: '0.00' };
export const balance50 = { balance: '50.00' };
export const balance100 = { balance: '100.00' };
/** Saldo padrão do Dashboard. */
export const balance180 = { balance: '180.00' };
export const balance1000 = { balance: '1000.00' };

/** Depósito de R$ 1.234,56 sobre saldo de R$ 50,00. */
export const depositSuccess = {
  id: uuid(100),
  amount: '1234.56',
  balance: '1284.56',
  occurredAt: '2026-10-30T16:12:00.000Z',
};
