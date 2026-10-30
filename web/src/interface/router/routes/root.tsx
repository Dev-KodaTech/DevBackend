import { createRootRouteWithContext, Outlet } from '@tanstack/react-router';
import type { RouterContext } from '../../app-context';
import { NotFoundScreen } from '../../screens/not-found/not-found-screen';
import { RootErrorScreen } from '../../screens/route-error/root-error-screen';

export const rootRoute = createRootRouteWithContext<RouterContext>()({
  component: Outlet,
  notFoundComponent: NotFoundScreen,
  errorComponent: RootErrorScreen,
});
