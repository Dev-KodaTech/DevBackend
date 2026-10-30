import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { noticeSearch } from '../search-schemas';
import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const depositRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/deposito',
  validateSearch: noticeSearch,
  component: lazyRouteComponent(() => import('../../screens/deposit/deposit-screen')),
  ...screenRouteDefaults,
});
