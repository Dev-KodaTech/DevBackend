import { describe, expect, it, vi } from 'vitest';
import type { ApiError } from '../../../src/application/api-error';
import type { AuthGateway } from '../../../src/application/ports';
import { registerAndLogin } from '../../../src/application/use-cases/register-and-login';
import type { LoginSession, RegisteredAccount } from '../../../src/domain/models';
import { err, ok, type Result } from '../../../src/domain/result';

const INPUT = { name: 'Ana Souza', email: 'Ana@Example.com', password: 's3nh4-forte' };

const ACCOUNT: RegisteredAccount = {
  id: '00000000-0000-4000-8000-000000000001',
  name: INPUT.name,
  email: INPUT.email,
  createdAt: new Date('2026-10-30T16:00:00.000Z'),
};

const SESSION: LoginSession = { token: 'token-de-teste', expiresInSeconds: 3600 };

const fakeAuth = ({
  register = ok(ACCOUNT),
  login = ok(SESSION),
}: {
  register?: Result<RegisteredAccount, ApiError>;
  login?: Result<LoginSession, ApiError>;
} = {}) =>
  ({
    register: vi.fn(() => Promise.resolve(register)),
    login: vi.fn(() => Promise.resolve(login)),
  }) satisfies AuthGateway;

describe('registerAndLogin', () => {
  it('cadastro ok + login ok → ok({ session })', async () => {
    const auth = fakeAuth();
    const result = await registerAndLogin({ auth }, INPUT);
    expect(result).toEqual(ok({ session: SESSION }));
    expect(auth.register).toHaveBeenCalledWith(INPUT);
    expect(auth.login).toHaveBeenCalledWith({ email: INPUT.email, password: INPUT.password });
    expect(auth.register.mock.invocationCallOrder[0]).toBeLessThan(
      auth.login.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it('cadastro falha → err(erro do cadastro) sem tentar o login', async () => {
    const failure: ApiError = { kind: 'EmailAlreadyRegistered' };
    const auth = fakeAuth({ register: err(failure) });
    const result = await registerAndLogin({ auth }, INPUT);
    expect(result).toEqual(err(failure));
    expect(auth.login).not.toHaveBeenCalled();
  });

  it('login falha após o cadastro → err(LoginAfterRegisterFailed) com a causa', async () => {
    const cause: ApiError = { kind: 'RateLimited', retryAfterSeconds: 60 };
    const auth = fakeAuth({ login: err(cause) });
    const result = await registerAndLogin({ auth }, INPUT);
    expect(result).toEqual(err({ kind: 'LoginAfterRegisterFailed', cause }));
  });

  it('a senha não é retida no resultado', async () => {
    for (const auth of [
      fakeAuth(),
      fakeAuth({ register: err({ kind: 'InternalError' }) }),
      fakeAuth({ login: err({ kind: 'InvalidCredentials' }) }),
    ]) {
      const result = await registerAndLogin({ auth }, INPUT);
      expect(JSON.stringify(result)).not.toContain(INPUT.password);
    }
  });
});
