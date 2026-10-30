import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { noticeSearch } from '../search-schemas';
import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const buyRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/compra',
  validateSearch: noticeSearch,
  component: lazyRouteComponent(() => import('../../screens/buy/buy-screen')),
  ...screenRouteDefaults,
});
