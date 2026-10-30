/*
 * Ponte Result ↔ TanStack Query (plan.md, Princípio III — exceção justificada).
 *
 * As portas devolvem Result<T, ApiError> e nunca lançam. O TanStack Query, porém, só gere
 * status, retry e "dado anterior + erro" (base do estado `stale`) a partir de uma rejeição.
 * Este é o ÚNICO módulo que converte `err` em rejeição: lança o próprio valor ApiError (não
 * uma Error), tipado globalmente por `Register.defaultError`, e quem o captura é o próprio
 * TanStack Query, na mesma camada. Por isso a regra only-throw-error é desligada só aqui.
 */
import type { ApiError } from '../../application/api-error';
import { err, type Result } from '../../domain/result';

export interface SessionGuard {
  /** `false` quando a sessão já expirou (e dispara o fluxo de expiração). */
  ensureActive(): boolean;
}

export interface BridgeOptions {
  /** Presente em chamadas autenticadas: checa a expiração antes de tocar a rede. */
  readonly session?: SessionGuard;
}

const UNAUTHENTICATED: ApiError = { kind: 'Unauthenticated' };

export const withSession =
  <A extends unknown[], T>(
    session: SessionGuard,
    fn: (...args: A) => Promise<Result<T, ApiError>>,
  ) =>
  (...args: A): Promise<Result<T, ApiError>> =>
    session.ensureActive() ? fn(...args) : Promise.resolve(err(UNAUTHENTICATED));

const unwrap = <T>(result: Result<T, ApiError>): T => {
  if (result.isOk) return result.value;
  throw result.error;
};

export const toQueryFn =
  <T>(fn: () => Promise<Result<T, ApiError>>, { session }: BridgeOptions = {}) =>
  async (): Promise<T> =>
    unwrap(await (session === undefined ? fn() : withSession(session, fn)()));

export const toMutationFn =
  <I, T>(fn: (input: I) => Promise<Result<T, ApiError>>, { session }: BridgeOptions = {}) =>
  async (input: I): Promise<T> =>
    unwrap(await (session === undefined ? fn(input) : withSession(session, fn)(input)));
