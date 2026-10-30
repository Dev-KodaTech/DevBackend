import { describe, expect, it } from 'vitest';
import { loginSchema } from '../../../../src/interface/forms/login-schema';

const errorOf = (input: { email: string; password: string }, field: 'email' | 'password') => {
  const result = loginSchema.safeParse(input);
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === field)?.message;
};

describe('loginSchema', () => {
  it('aceita e-mail válido e senha não vazia', () => {
    expect(loginSchema.safeParse({ email: 'ana@example.com', password: 'x' }).success).toBe(true);
  });

  it('exige e-mail válido', () => {
    expect(errorOf({ email: 'ana', password: 'x' }, 'email')).toBe('Informe um e-mail válido');
  });

  it('exige senha não vazia', () => {
    expect(errorOf({ email: 'ana@example.com', password: '' }, 'password')).toBe(
      'Informe sua senha',
    );
  });
});
