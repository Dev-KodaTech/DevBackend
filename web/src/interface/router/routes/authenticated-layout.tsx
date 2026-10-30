import { createRoute, Outlet } from '@tanstack/react-router';
import { AppShell } from '../../components/layout/app-shell';
import { RouteErrorScreen } from '../../screens/route-error/route-error-screen';
import { useSessionExpiry } from '../../session/use-session-expiry';
import { requireSession } from '../guards';
import { rootRoute } from './root';

// Diálogos e demais estados de UI vivem abaixo deste layout: ao expirar a sessão, a ida ao
// Login desmonta tudo e nenhum diálogo sobrevive.
function AuthenticatedLayout() {
  useSessionExpiry();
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
