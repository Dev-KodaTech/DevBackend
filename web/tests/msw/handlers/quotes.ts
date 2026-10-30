import { historyFull, quoteCurrent } from '../fixtures';
import { json, route } from '../route';

export const quoteHandlers = [
  route('GET /v1/quotes/current', () => json(quoteCurrent)),
  route('GET /v1/quotes/history', () => json(historyFull)),
];
