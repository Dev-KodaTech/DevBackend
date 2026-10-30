import { createRoute, lazyRouteComponent } from '@tanstack/react-router';

import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const dashboardRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/',
  component: lazyRouteComponent(() => import('../../screens/dashboard/dashboard-screen')),
  ...screenRouteDefaults,
});
