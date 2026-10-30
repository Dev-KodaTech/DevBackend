import { LoadingState } from '../../components/feedback/loading-state';
import { states } from '../../i18n/messages';
import { RouteErrorScreen } from '../../screens/route-error/route-error-screen';

/** Comuns a toda rota de tela: esqueleto acessível no carregamento e erro dentro do layout. */
export const screenRouteDefaults = {
  pendingComponent: () => <LoadingState blockName={states.loading} />,
  errorComponent: RouteErrorScreen,
} as const;
