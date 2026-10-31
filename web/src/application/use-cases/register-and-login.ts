import type { LoginSession } from '../../domain/models';
import { err, ok, type Result } from '../../domain/result';
import type { ApiError } from '../api-error';
import type { AuthGateway, RegisterInput } from '../ports';

export interface LoginAfterRegisterFailed {
  readonly kind: 'LoginAfterRegisterFailed';
  readonly cause: ApiError;
}

export type RegisterAndLoginError = ApiError | LoginAfterRegisterFailed;

/** Cadastro seguido de login automático (FR-004); a senha não sobrevive no resultado. */
export const registerAndLogin = async (
  { auth }: { readonly auth: AuthGateway },
  { name, email, password }: RegisterInput,
): Promise<Result<{ session: LoginSession }, RegisterAndLoginError>> => {
  const registered = await auth.register({ name, email, password });
  if (!registered.isOk) return registered;

  const login = await auth.login({ email, password });
  if (!login.isOk) return err({ kind: 'LoginAfterRegisterFailed', cause: login.error });
  return ok({ session: login.value });
};
