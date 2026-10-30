import { loginSuccess, registerSuccess } from '../fixtures';
import { json, route } from '../route';

export const authHandlers = [
  route('POST /v1/accounts', () => json(registerSuccess, 201)),
  route('POST /v1/auth/login', () => json(loginSuccess)),
];
