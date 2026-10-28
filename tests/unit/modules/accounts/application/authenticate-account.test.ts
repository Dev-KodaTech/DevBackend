import { beforeEach, describe, expect, it } from 'vitest';

import { AuthenticateAccount } from '../../../../../src/modules/accounts/application/authenticate-account.js';
import { Money } from '../../../../../src/shared/domain/money.js';
import { InMemoryAccountRepository } from '../../../../support/fakes/in-memory-account-repository.js';

const ACCOUNT_ID = '00000000-0000-7000-8000-000000000001';

describe('AuthenticateAccount', () => {
  let authenticateAccount: AuthenticateAccount;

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
    authenticateAccount = new AuthenticateAccount(accounts);
  });

  it('sub de conta existente → ok(accountId)', async () => {
    expect(await authenticateAccount.execute(ACCOUNT_ID)).toEqual({
      isOk: true,
      value: ACCOUNT_ID,
    });
  });

  it('conta inexistente → Unauthenticated', async () => {
    expect(await authenticateAccount.execute('00000000-0000-7000-8000-000000000999')).toEqual({
      isOk: false,
      error: { kind: 'Unauthenticated' },
    });
  });
});
