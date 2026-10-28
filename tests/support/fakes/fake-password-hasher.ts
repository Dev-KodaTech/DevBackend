import type { PasswordHasher } from '../../../src/modules/accounts/application/password-hasher.js';

const PREFIX = 'fake-hash:';

/** Hash reversível e marcado (`fake-hash:<senha>`); registra as chamadas de `verify`. */
export class FakePasswordHasher implements PasswordHasher {
  readonly verifyCalls: { hash: string; plain: string }[] = [];

  hash(plain: string): Promise<string> {
    return Promise.resolve(`${PREFIX}${plain}`);
  }

  verify(hash: string, plain: string): Promise<boolean> {
    this.verifyCalls.push({ hash, plain });
    return Promise.resolve(hash === `${PREFIX}${plain}`);
  }
}
