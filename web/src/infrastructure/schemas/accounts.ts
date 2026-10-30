import { z } from 'zod';
import { instant } from './primitives';

export const registerResponse = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  createdAt: instant,
});

export const loginResponse = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal('Bearer'),
  expiresIn: z.int().positive(),
});
