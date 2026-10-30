import { createRoute, lazyRouteComponent } from '@tanstack/react-router';

import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const marketRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/mercado',
  component: lazyRouteComponent(() => import('../../screens/market/market-screen')),
  ...screenRouteDefaults,
});
