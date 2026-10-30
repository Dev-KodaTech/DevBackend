import { useQueryClient } from '@tanstack/react-query';
import { createRoute, Outlet, useRouter } from '@tanstack/react-router';
import { useEffect } from 'react';
import { useSessionController } from '../../app-context';
import { AppShell } from '../../components/layout/app-shell';
import { BalanceIndicator } from '../../components/layout/balance-indicator';
import { queryKeys } from '../../queries/query-keys';
import { RouteErrorScreen } from '../../screens/route-error/route-error-screen';
import { useSessionExpiry } from '../../session/use-session-expiry';
import { requireSession } from '../guards';
import { rootRoute } from './root';

/** Reconsulta o saldo a cada navegação concluída (FR-013). */
const useRefetchBalanceOnNavigation = (): void => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const sessionController = useSessionController();

  useEffect(
    () =>
      router.subscribe('onResolved', () => {
        // Ao sair ou expirar, a navegação para o Login também resolve: sem sessão, nada a fazer.
        if (!sessionController.isActive()) return;
        void queryClient.invalidateQueries(
          { queryKey: queryKeys.balance },
          { cancelRefetch: false },
        );
      }),
    [router, queryClient, sessionController],
  );
};

// Diálogos e demais estados de UI vivem abaixo deste layout: ao expirar a sessão, a ida ao
// Login desmonta tudo e nenhum diálogo sobrevive.
function AuthenticatedLayout() {
  useSessionExpiry();
  useRefetchBalanceOnNavigation();
  return (
    <AppShell balance={<BalanceIndicator />}>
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
