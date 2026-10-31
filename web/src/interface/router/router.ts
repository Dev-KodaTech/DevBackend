import { createRouter } from '@tanstack/react-router';
import type { RouterContext } from '../app-context';
import { authenticatedLayout } from './routes/authenticated-layout';
import { buyRoute } from './routes/buy';
import { dashboardRoute } from './routes/dashboard';
import { depositRoute } from './routes/deposit';
import { loginRoute } from './routes/login';
import { marketRoute } from './routes/market';
import { positionsRoute } from './routes/positions';
import { registerRoute } from './routes/register';
import { rootRoute } from './routes/root';
import { sellRoute } from './routes/sell';
import { statementRoute } from './routes/statement';

export const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  authenticatedLayout.addChildren([
    dashboardRoute,
    depositRoute,
    buyRoute,
    sellRoute,
    positionsRoute,
    statementRoute,
    marketRoute,
  ]),
]);

export interface AppRouterOptions {
  readonly context: RouterContext;
  /** Em testes: `createMemoryHistory`. */
  readonly history?: Parameters<typeof createRouter>[0]['history'];
}

export const createAppRouter = ({ context, history }: AppRouterOptions) =>
  createRouter({
    routeTree,
    context,
    defaultPreload: 'intent',
    defaultPendingMs: 200,
    defaultPendingMinMs: 0,
    ...(history === undefined ? {} : { history }),
  });

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
