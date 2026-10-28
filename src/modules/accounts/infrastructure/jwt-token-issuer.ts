import type { IssuedToken, TokenIssuer } from '../application/token-issuer.js';

/** Função `sign` do `@fastify/jwt` (HS256); `expiresIn` numérico é interpretado em segundos. */
export type SignJwt = (payload: { sub: string }, options: { expiresIn: number }) => string;

export class JwtTokenIssuer implements TokenIssuer {
  constructor(
    private readonly sign: SignJwt,
    private readonly expiresInSeconds: number,
  ) {}

  issue(accountId: string): IssuedToken {
    const accessToken = this.sign({ sub: accountId }, { expiresIn: this.expiresInSeconds });
    return { accessToken, expiresIn: this.expiresInSeconds };
  }
}
