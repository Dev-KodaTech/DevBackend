import type { ApiError } from '../../application/api-error';

/**
 * Estado de um bloco alimentado por uma query: `stale` guarda o último dado junto do erro da
 * nova tentativa e nunca deve ser exibido como valor atual (data-model.md §2).
 */
export type BlockState<T> =
  | { readonly status: 'loading' }
  | { readonly status: 'current'; readonly data: T }
  | { readonly status: 'stale'; readonly data: T; readonly error: ApiError }
  | { readonly status: 'unavailable'; readonly error: ApiError };

export const blockStateOf = <T>(data: T | undefined, error: ApiError | null): BlockState<T> => {
  if (error !== null) {
    return data === undefined ? { status: 'unavailable', error } : { status: 'stale', data, error };
  }
  return data === undefined ? { status: 'loading' } : { status: 'current', data };
};

export interface UseBlockResult<T> {
  readonly state: BlockState<T>;
  /** Refaz só a query deste bloco. */
  readonly refresh: () => void;
}
