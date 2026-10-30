import { balance180, depositSuccess } from '../fixtures';
import { json, route } from '../route';

export const walletHandlers = [
  route('GET /v1/balance', () => json(balance180)),
  route('POST /v1/deposits', () => json(depositSuccess, 201)),
];
