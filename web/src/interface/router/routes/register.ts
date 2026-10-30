import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { publicOnly } from '../guards';
import { rootRoute } from './root';
import { screenRouteDefaults } from './route-defaults';

export const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/cadastro',
  beforeLoad: ({ context }) => {
    publicOnly({ context, search: {} });
  },
  component: lazyRouteComponent(() => import('../../screens/register/register-screen')),
  ...screenRouteDefaults,
});
