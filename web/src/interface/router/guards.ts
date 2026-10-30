import { redirect, type ParsedLocation } from '@tanstack/react-router';
import type { RouterContext } from '../app-context';
import { pathnameOf, type ProtectedPath } from './protected-paths';

export { pathnameOf } from './protected-paths';

interface GuardInput {
  readonly context: RouterContext;
  readonly location: ParsedLocation;
}

/** Rotas protegidas: sem sessão válida, descarta resíduos e vai ao Login com o destino. */
export const requireSession = ({ context, location }: GuardInput): void => {
  if (context.sessionController.isActive()) return;
  context.sessionController.reset();
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- redirect do roteador é lançado por design
  throw redirect({ to: '/login', search: { redirect: pathnameOf(location) }, replace: true });
};

/** Login e Cadastro: com sessão válida, segue para o destino pedido. */
export const publicOnly = ({
  context,
  search,
}: {
  readonly context: RouterContext;
  readonly search: { readonly redirect?: ProtectedPath | undefined };
}): void => {
  if (!context.sessionController.isActive()) return;
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- redirect do roteador é lançado por design
  throw redirect({ to: search.redirect ?? '/', replace: true });
};
