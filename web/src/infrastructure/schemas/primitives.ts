import { z } from 'zod';
import { btcFromDecimalString } from '../../domain/bitcoin-amount';
import { isValidCivilDate } from '../../domain/models';
import { moneyFromDecimalString } from '../../domain/money';

// Primitivos do contrato da 001 (http-api.md, "Convenções") → tipos do domínio.

export const moneyString = z
  .string()
  .regex(/^\d+\.\d{2}$/)
  .transform((text, ctx) => {
    const parsed = moneyFromDecimalString(text);
    if (parsed.isOk) return parsed.value;
    ctx.addIssue({ code: 'custom', message: 'valor monetário inválido' });
    return z.NEVER;
  });

export const btcString = z
  .string()
  .regex(/^\d+\.\d{8}$/)
  .transform((text, ctx) => {
    const parsed = btcFromDecimalString(text);
    if (parsed.isOk) return parsed.value;
    ctx.addIssue({ code: 'custom', message: 'quantidade de BTC inválida' });
    return z.NEVER;
  });

/** Mantido como string da API (`"-1.00"`); formatado sem reconversão numérica. */
export const percentString = z.string().regex(/^-?\d+\.\d{2}$/);

export const instant = z.iso.datetime().transform((text) => new Date(text));

export const civilDate = z.iso.date().transform((text, ctx) => {
  if (isValidCivilDate(text)) return text;
  ctx.addIssue({ code: 'custom', message: 'data civil inexistente' });
  return z.NEVER;
});
