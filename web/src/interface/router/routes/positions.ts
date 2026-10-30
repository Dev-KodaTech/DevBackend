import { createRoute, lazyRouteComponent } from '@tanstack/react-router';

import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const positionsRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/posicao',
  component: lazyRouteComponent(() => import('../../screens/positions/positions-screen')),
  ...screenRouteDefaults,
});
