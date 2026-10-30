export type Result<T, E> = { isOk: true; value: T } | { isOk: false; error: E };

export const ok = <T>(value: T): Result<T, never> => ({ isOk: true, value });

export const err = <E>(error: E): Result<never, E> => ({ isOk: false, error });

export const mapResult = <T, U, E>(result: Result<T, E>, fn: (value: T) => U): Result<U, E> =>
  result.isOk ? ok(fn(result.value)) : result;
