import { describe, expect, it } from 'vitest';
import { registerSchema } from '../../../../src/interface/forms/register-schema';

const VALID = {
  name: 'Ana Souza',
  email: 'ana@example.com',
  password: 's3nh4-forte',
  passwordConfirmation: 's3nh4-forte',
};

/** Mensagem do primeiro erro de `field`, ou `undefined` se o campo é válido. */
const errorOf = (input: Partial<typeof VALID>, field: keyof typeof VALID): string | undefined => {
  const result = registerSchema.safeParse({ ...VALID, ...input });
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === field)?.message;
};

describe('registerSchema', () => {
  it('aceita um cadastro válido', () => {
    expect(registerSchema.safeParse(VALID).success).toBe(true);
  });

  it('nome: vazio (ou só espaços) recusado, 120 aceito, 121 recusado', () => {
    expect(errorOf({ name: '' }, 'name')).toBe('Informe seu nome');
    expect(errorOf({ name: '   ' }, 'name')).toBe('Informe seu nome');
    expect(errorOf({ name: 'a'.repeat(120) }, 'name')).toBeUndefined();
    expect(errorOf({ name: 'a'.repeat(121) }, 'name')).toBe('O nome pode ter até 120 caracteres');
  });

  it('e-mail inválido recusado', () => {
    expect(errorOf({ email: 'ana' }, 'email')).toBe('Informe um e-mail válido');
    expect(errorOf({ email: 'ana@' }, 'email')).toBe('Informe um e-mail válido');
    expect(errorOf({ email: '' }, 'email')).toBe('Informe um e-mail válido');
  });

  it('senha: 7 recusada, 8 e 128 aceitas, 129 recusada', () => {
    const tooShort = 'A senha deve ter ao menos 8 caracteres';
    const tooLong = 'A senha pode ter até 128 caracteres';
    const at = (password: string) =>
      errorOf({ password, passwordConfirmation: password }, 'password');
    expect(at('a'.repeat(7))).toBe(tooShort);
    expect(at('a'.repeat(8))).toBeUndefined();
    expect(at('a'.repeat(128))).toBeUndefined();
    expect(at('a'.repeat(129))).toBe(tooLong);
  });

  it('confirmação diferente → erro em passwordConfirmation', () => {
    expect(errorOf({ passwordConfirmation: 'outra-senha' }, 'passwordConfirmation')).toBe(
      'As senhas não conferem',
    );
    expect(errorOf({ passwordConfirmation: 'outra-senha' }, 'password')).toBeUndefined();
  });

  it('e-mail segue como digitado (maiúsculas preservadas)', () => {
    const result = registerSchema.parse({ ...VALID, email: 'Ana@Example.com' });
    expect(result.email).toBe('Ana@Example.com');
  });
});
