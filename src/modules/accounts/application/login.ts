import {
  invalidCredentials,
  type InvalidCredentials,
  type PersistenceFailure,
} from '../../../shared/application/app-error.js';
import { err, ok, type Result } from '../../../shared/domain/result.js';
import { normalizeEmail } from '../domain/account.js';
import type { AccountRepository } from './account-repository.js';
import type { PasswordHasher } from './password-hasher.js';
import type { TokenIssuer } from './token-issuer.js';

/**
 * Hash argon2id (mesmos parâmetros do cadastro) de uma senha aleatória descartada. Com e-mail
 * inexistente a senha é verificada contra ele, igualando tempo e resposta (FR-006, SC-010).
 */
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,p=1,t=2$3hXNcaMfGRzp32nJW5KLEw$vsaPqPt8G2wy8cc61052GbeivEmaUZEy1WuQsgAPcEg';

export type LoginInput = { readonly email: string; readonly password: string };

export type LoginOutput = {
  readonly accessToken: string;
  readonly tokenType: 'Bearer';
  readonly expiresIn: number;
};

export class Login {
  constructor(
    private readonly accounts: AccountRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenIssuer: TokenIssuer,
  ) {}

  async execute(
    input: LoginInput,
  ): Promise<Result<LoginOutput, InvalidCredentials | PersistenceFailure>> {
    const found = await this.accounts.findByEmail(normalizeEmail(input.email));
    if (!found.isOk) return found;

    const account = found.value;
    const isPasswordValid = await this.passwordHasher.verify(
      account?.passwordHash ?? DUMMY_PASSWORD_HASH,
      input.password,
    );
    if (account === null || !isPasswordValid) return err(invalidCredentials());

    const { accessToken, expiresIn } = this.tokenIssuer.issue(account.id);
    return ok({ accessToken, tokenType: 'Bearer', expiresIn });
  }
}
