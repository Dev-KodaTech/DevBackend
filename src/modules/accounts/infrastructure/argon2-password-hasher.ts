import argon2, { type HashOptions } from 'argon2';

import type { PasswordHasher } from '../application/password-hasher.js';

/** Parâmetros mínimos recomendados pela OWASP para argon2id (m=19 MiB, t=2, p=1). */
const OPTIONS: HashOptions = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export class Argon2PasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return argon2.hash(plain, OPTIONS);
  }

  async verify(hash: string, plain: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plain);
    } catch {
      return false;
    }
  }
}
