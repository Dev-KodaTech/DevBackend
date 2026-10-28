import { beforeEach, describe, expect, it } from 'vitest';

import {
  DUMMY_PASSWORD_HASH,
  Login,
} from '../../../../../src/modules/accounts/application/login.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { FakePasswordHasher } from '../../../../support/fakes/fake-password-hasher.js';
import { FakeTokenIssuer } from '../../../../support/fakes/fake-token-issuer.js';
import { InMemoryAccountRepository } from '../../../../support/fakes/in-memory-account-repository.js';

const ACCOUNT_ID = '00000000-0000-7000-8000-000000000001';

describe('Login', () => {
  let hasher: FakePasswordHasher;
  let login: Login;

  beforeEach(() => {
    const accounts = new InMemoryAccountRepository();
    accounts.add({
      id: ACCOUNT_ID,
      name: 'Ana Souza',
      email: 'ana@example.com',
      passwordHash: 'fake-hash:s3nh4-forte',
      balance: Money.ZERO,
      createdAt: new Date('2026-10-27T13:00:00.000Z'),
    });
    hasher = new FakePasswordHasher();
    login = new Login(accounts, hasher, new FakeTokenIssuer(3600));
  });

  it('credenciais corretas → token Bearer com expiresIn 3600', async () => {
    const result = await login.execute({ email: 'ana@example.com', password: 's3nh4-forte' });

    expect(result).toEqual({
      isOk: true,
      value: { accessToken: `token-for-${ACCOUNT_ID}`, tokenType: 'Bearer', expiresIn: 3600 },
    });
  });

  it('normaliza o e-mail antes de buscar a conta', async () => {
    const result = await login.execute({ email: ' ANA@Example.com ', password: 's3nh4-forte' });

    expect(result.isOk).toBe(true);
  });

  it('senha errada e e-mail inexistente → o mesmo InvalidCredentials', async () => {
    const wrongPassword = await login.execute({ email: 'ana@example.com', password: 'errada!!' });
    const unknownEmail = await login.execute({ email: 'bia@example.com', password: 's3nh4-forte' });

    expect(wrongPassword).toEqual({ isOk: false, error: { kind: 'InvalidCredentials' } });
    expect(unknownEmail).toEqual(wrongPassword);
  });

  it('com e-mail inexistente verifica a senha contra o hash dummy fixo', async () => {
    await login.execute({ email: 'bia@example.com', password: 's3nh4-forte' });

    expect(hasher.verifyCalls).toEqual([{ hash: DUMMY_PASSWORD_HASH, plain: 's3nh4-forte' }]);
    expect(DUMMY_PASSWORD_HASH).toMatch(/^\$argon2id\$/);
  });
});
