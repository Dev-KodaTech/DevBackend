export type IssuedToken = {
  readonly accessToken: string;
  /** Validade em segundos. */
  readonly expiresIn: number;
};

export interface TokenIssuer {
  issue(accountId: string): IssuedToken;
}
