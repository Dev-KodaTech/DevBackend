import { z } from 'zod';
import { PROTECTED_PATHS } from './protected-paths';

// Search params validados (contracts/routes.md). Valores inválidos caem no padrão, nunca em
// erro; chaves desconhecidas são descartadas.

export const loginSearch = z.object({
  // Ausente fica ausente (a URL de "Sair" não ganha `?redirect=/`); quem lê usa `?? '/'`.
  redirect: z.enum(PROTECTED_PATHS).optional().catch('/'),
  reason: z
    .enum(['expired', 'expired-during-operation', 'account-created'])
    .optional()
    .catch(undefined),
});

export type LoginSearch = z.output<typeof loginSearch>;

export const statementSearch = z.object({
  from: z.iso.date().optional().catch(undefined),
  to: z.iso.date().optional().catch(undefined),
});

export const noticeSearch = z.object({
  notice: z.literal('verify-operation').optional().catch(undefined),
});
