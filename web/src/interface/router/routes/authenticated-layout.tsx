import { createRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '../../components/layout/app-shell';
import { RouteErrorScreen } from '../../screens/route-error/route-error-screen';
import { requireSession } from '../guards';
import { rootRoute } from './root';

function AuthenticatedLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

/** Rota sem caminho que protege todas as telas autenticadas e monta o shell. */
export const authenticatedLayout = createRoute({
  getParentRoute: () => rootRoute,
  id: 'authenticated',
  beforeLoad: requireSession,
  component: AuthenticatedLayout,
  errorComponent: RouteErrorScreen,
});
