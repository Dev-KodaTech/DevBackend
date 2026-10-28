import { z } from 'zod';

/** Normaliza antes de validar o formato, para aceitar `" ANA@Example.com "`. */
const email = z.string().trim().toLowerCase().pipe(z.email());

export const registerAccountBody = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  password: z.string().min(8).max(128),
});

export const registerAccountResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  createdAt: z.iso.datetime(),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const loginResponse = z.object({
  accessToken: z.string(),
  tokenType: z.literal('Bearer'),
  expiresIn: z.number().int().positive(),
});
