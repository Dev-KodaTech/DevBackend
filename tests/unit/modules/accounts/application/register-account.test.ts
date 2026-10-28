import { beforeEach, describe, expect, it } from 'vitest';

import { RegisterAccount } from '../../../../../src/modules/accounts/application/register-account.js';
import { FakeClock } from '../../../../support/fakes/fake-clock.js';
import { FakePasswordHasher } from '../../../../support/fakes/fake-password-hasher.js';
import { InMemoryAccountRepository } from '../../../../support/fakes/in-memory-account-repository.js';
import { SequentialIdGenerator } from '../../../../support/fakes/sequential-id-generator.js';

describe('RegisterAccount', () => {
  let accounts: InMemoryAccountRepository;
  let registerAccount: RegisterAccount;
  const clock = new FakeClock('2026-10-27T13:00:00.000Z');

  beforeEach(() => {
    accounts = new InMemoryAccountRepository();
    registerAccount = new RegisterAccount(
      accounts,
      new FakePasswordHasher(),
      new SequentialIdGenerator(),
      clock,
    );
  });

  it('cria a conta com saldo 0, e-mail normalizado e nome com trim', async () => {
    const result = await registerAccount.execute({
      name: '  Ana Souza  ',
      email: '  ANA@Example.com ',
      password: 's3nh4-forte',
    });

    expect(result).toEqual({
      isOk: true,
      value: {
        id: '00000000-0000-7000-8000-000000000001',
        name: 'Ana Souza',
        email: 'ana@example.com',
        createdAt: new Date('2026-10-27T13:00:00.000Z'),
      },
    });
    const [stored] = accounts.all;
    expect(stored?.balance.cents).toBe(0n);
    expect(stored?.email).toBe('ana@example.com');
  });

  it('salva somente o hash da senha e não a devolve', async () => {
    const result = await registerAccount.execute({
      name: 'Ana Souza',
      email: 'ana@example.com',
      password: 's3nh4-forte',
    });

    expect(accounts.all[0]?.passwordHash).toBe('fake-hash:s3nh4-forte');
    expect(accounts.all[0]).not.toHaveProperty('password');
    expect(result.isOk && result.value).not.toHaveProperty('password');
    expect(result.isOk && result.value).not.toHaveProperty('passwordHash');
  });

  it('e-mail repetido, inclusive com outra caixa, → EmailAlreadyRegistered', async () => {
    await registerAccount.execute({
      name: 'Ana Souza',
      email: 'ana@example.com',
      password: 's3nh4-forte',
    });

    const result = await registerAccount.execute({
      name: 'Outra Ana',
      email: 'ANA@Example.com',
      password: 'outra-senha',
    });

    expect(result).toEqual({ isOk: false, error: { kind: 'EmailAlreadyRegistered' } });
    expect(accounts.all).toHaveLength(1);
  });
});
