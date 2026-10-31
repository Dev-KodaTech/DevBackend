import { z } from 'zod';
import { formErrors } from '../i18n/messages';

export const loginSchema = z.object({
  email: z.email(formErrors.emailInvalid),
  password: z.string().min(1, formErrors.passwordRequired),
});

export type LoginValues = z.input<typeof loginSchema>;
