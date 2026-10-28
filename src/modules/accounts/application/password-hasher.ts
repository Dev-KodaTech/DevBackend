export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  /** Falha ao verificar (hash corrompido etc.) conta como senha incorreta. */
  verify(hash: string, plain: string): Promise<boolean>;
}
