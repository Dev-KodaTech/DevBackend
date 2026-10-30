import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { publicOnly } from '../guards';
import { loginSearch } from '../search-schemas';
import { rootRoute } from './root';
import { screenRouteDefaults } from './route-defaults';

export const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  validateSearch: loginSearch,
  beforeLoad: publicOnly,
  component: lazyRouteComponent(() => import('../../screens/login/login-screen')),
  ...screenRouteDefaults,
});
