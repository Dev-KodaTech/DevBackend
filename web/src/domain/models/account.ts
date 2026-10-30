export interface RegisteredAccount {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly createdAt: Date;
}

export interface LoginSession {
  readonly token: string;
  readonly expiresInSeconds: number;
}
