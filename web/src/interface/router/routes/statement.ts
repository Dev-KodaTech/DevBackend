import { createRoute, lazyRouteComponent } from '@tanstack/react-router';
import { statementSearch } from '../search-schemas';
import { authenticatedLayout } from './authenticated-layout';
import { screenRouteDefaults } from './route-defaults';

export const statementRoute = createRoute({
  getParentRoute: () => authenticatedLayout,
  path: '/extrato',
  validateSearch: statementSearch,
  component: lazyRouteComponent(() => import('../../screens/statement/statement-screen')),
  ...screenRouteDefaults,
});
