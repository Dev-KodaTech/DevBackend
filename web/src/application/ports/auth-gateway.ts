import type { LoginSession, RegisteredAccount } from '../../domain/models';
import type { Result } from '../../domain/result';
import type { ApiError } from '../api-error';

export interface RegisterInput {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export interface LoginInput {
  readonly email: string;
  readonly password: string;
}

export interface AuthGateway {
  register(input: RegisterInput): Promise<Result<RegisteredAccount, ApiError>>;
  login(input: LoginInput): Promise<Result<LoginSession, ApiError>>;
}
