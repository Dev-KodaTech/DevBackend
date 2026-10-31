import { z } from 'zod';
import { formErrors } from '../i18n/messages';

// Regras de formato da 001 checadas antes do envio (FR-002); o e-mail segue como digitado.
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, formErrors.nameRequired).max(120, formErrors.nameTooLong),
    email: z.email(formErrors.emailInvalid),
    password: z.string().min(8, formErrors.passwordTooShort).max(128, formErrors.passwordTooLong),
    passwordConfirmation: z.string(),
  })
  .refine((values) => values.passwordConfirmation === values.password, {
    message: formErrors.passwordMismatch,
    path: ['passwordConfirmation'],
  });

export type RegisterValues = z.input<typeof registerSchema>;
