import type { TokenIssuer } from '../../../src/modules/accounts/application/token-issuer.js';

/** Token previsível (`token-for-<accountId>`) com validade fixa. */
export class FakeTokenIssuer implements TokenIssuer {
  constructor(private readonly expiresIn = 3600) {}

  issue(accountId: string) {
    return { accessToken: `token-for-${accountId}`, expiresIn: this.expiresIn };
  }
}
