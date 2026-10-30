import { authHandlers } from './auth';
import { investmentHandlers } from './investments';
import { quoteHandlers } from './quotes';
import { statementHandlers } from './statement';
import { walletHandlers } from './wallet';

/** Handlers padrão: um caminho feliz para cada um dos 11 endpoints da 001. */
export const handlers = [
  ...authHandlers,
  ...walletHandlers,
  ...quoteHandlers,
  ...investmentHandlers,
  ...statementHandlers,
];
