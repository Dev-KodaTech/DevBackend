/** Únicos destinos válidos para `redirect` após o login (contracts/routes.md). */
export const PROTECTED_PATHS = [
  '/',
  '/deposito',
  '/compra',
  '/venda',
  '/posicao',
  '/extrato',
  '/mercado',
] as const;

export type ProtectedPath = (typeof PROTECTED_PATHS)[number];

export const isProtectedPath = (pathname: string): pathname is ProtectedPath =>
  (PROTECTED_PATHS as readonly string[]).includes(pathname);

/** Só o `pathname`; fora das rotas protegidas cai em `/` (previne open redirect). */
export const pathnameOf = (location: { readonly pathname: string }): ProtectedPath =>
  isProtectedPath(location.pathname) ? location.pathname : '/';

/** Telas de operação financeira que exibem `notice=verify-operation`. */
export const OPERATION_PATHS = [
  '/deposito',
  '/compra',
  '/venda',
] as const satisfies readonly ProtectedPath[];
