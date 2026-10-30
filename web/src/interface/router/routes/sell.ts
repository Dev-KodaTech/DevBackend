import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { noticeSearch } from '../search-schemas';
import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const sellRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/venda',
  validateSearch: noticeSearch,
  component: lazyRouteComponent(() => import('../../screens/sell/sell-screen')),
  ...screenRouteDefaults,
});
