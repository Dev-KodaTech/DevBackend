import { uuid } from './ids';

export const CREDENTIALS = {
  name: 'Ana Souza',
  email: 'ana@example.com',
  password: 's3nh4-forte',
} as const;

export const OTHER_CREDENTIALS = {
  name: 'Bruno Lima',
  email: 'bruno@example.com',
  password: 'outra-s3nh4',
} as const;

export const TOKEN = 'token-de-teste';

export const registerSuccess = {
  id: uuid(1),
  name: CREDENTIALS.name,
  email: CREDENTIALS.email,
  createdAt: '2026-10-30T16:00:00.000Z',
};

export const loginSuccess = { accessToken: TOKEN, tokenType: 'Bearer', expiresIn: 3600 };
