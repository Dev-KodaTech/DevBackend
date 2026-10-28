import type { Money } from '../../../shared/domain/money.js';

export type Account = {
  readonly id: string;
  /** 1–120 caracteres, `trim`. */
  readonly name: string;
  /** lowercase + `trim`. */
  readonly email: string;
  /** argon2id; nunca retornado nem logado (FR-004). */
  readonly passwordHash: string;
  readonly balance: Money;
  readonly createdAt: Date;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}
