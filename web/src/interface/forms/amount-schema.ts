import { z } from 'zod';
import { parseAmountPtBr, type AmountInputError } from '../../domain/amount-input';
import { formErrors } from '../i18n/messages';

const AMOUNT_ERRORS: Record<AmountInputError, string> = {
  Empty: formErrors.amountEmpty,
  TooManyDecimals: formErrors.amountTooManyDecimals,
  Zero: formErrors.amountZero,
  InvalidFormat: formErrors.amountInvalidFormat,
  TooLarge: formErrors.amountTooLarge,
};

/** Texto pt-BR do campo de valor → `Money`, sem arredondar o que o cliente digitou (FR-020). */
export const amountSchema = z.string().transform((text, ctx) => {
  const parsed = parseAmountPtBr(text);
  if (parsed.isOk) return parsed.value;
  ctx.addIssue({ code: 'custom', message: AMOUNT_ERRORS[parsed.error] });
  return z.NEVER;
});
