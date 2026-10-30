import { QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import type { HttpHandler } from 'msw';
import type { ReactNode } from 'react';
import { I18nProvider } from 'react-aria-components';
import { render, type RenderResult } from 'vitest-browser-react';
import type { RouterContext } from '../../../src/interface/app-context';
import { buildContainer, type Container } from '../../../src/main/container';
import { TOKEN } from '../../msw/fixtures';
import { requestLog, type LoggedRequest } from '../../msw/scenarios';
import { worker } from './worker';

export interface SeedSessionOptions {
  /** Tempo até a expiração, a partir de `now`. */
  readonly expiresInMs: number;
  readonly token?: string;
  readonly now?: number;
}

/** Grava uma sessão no sessionStorage da aba, como após um login (antes do render). */
export const seedSession = ({
  expiresInMs,
  token = TOKEN,
  now = Date.now(),
}: SeedSessionOptions) => {
  const session = { token, expiresAt: now + expiresInMs };
  sessionStorage.setItem('session', JSON.stringify(session));
  return session;
};

export const getRequestLog = (): readonly LoggedRequest[] => [...requestLog];

export interface RenderWithProvidersOptions {
  /** Semeia uma sessão válida (ou expirada, com `expiresInMs <= 0`). */
  readonly session?: SeedSessionOptions;
  /** Handlers que sobrepõem os padrões do MSW (ex.: `scenarios.quoteUnavailable()`). */
  readonly scenarios?: readonly HttpHandler[];
  /** Rota inicial da aplicação real; com `ui`, só define a URL do roteador de teste. */
  readonly initialPath?: string;
  readonly now?: () => number;
}

export interface RenderWithProvidersResult {
  readonly screen: RenderResult;
  readonly app: Container;
}

const testRouterFor = (ui: ReactNode, context: RouterContext, initialPath: string) =>
  createRouter({
    routeTree: createRootRouteWithContext<RouterContext>()({ component: () => ui }),
    context,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });

/**
 * Monta a aplicação com o mesmo composition root de produção (gateways HTTP reais apontando
 * para o MSW), histórico em memória e QueryClient sem retry. Sem `ui`, renderiza a árvore de
 * rotas real em `initialPath`; com `ui`, renderiza só o componente dentro dos providers.
 */
export const renderWithProviders = async (
  ui: ReactNode | null,
  { session, scenarios = [], initialPath = '/', now }: RenderWithProvidersOptions = {},
): Promise<RenderWithProvidersResult> => {
  if (session !== undefined) seedSession(session);
  if (scenarios.length > 0) worker.use(...scenarios);

  const app = buildContainer({
    history: createMemoryHistory({ initialEntries: [initialPath] }),
    ...(now === undefined ? {} : { now }),
  });
  app.queryClient.setDefaultOptions({ queries: { retry: false }, mutations: { retry: 0 } });

  const router = ui === null ? app.router : testRouterFor(ui, app.context, initialPath);

  const screen = await render(
    <QueryClientProvider client={app.queryClient}>
      <I18nProvider locale="pt-BR">
        <RouterProvider router={router} />
      </I18nProvider>
    </QueryClientProvider>,
  );
  return { screen, app };
};
