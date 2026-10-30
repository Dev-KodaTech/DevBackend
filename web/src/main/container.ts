import { createAppRouter, type AppRouter } from '../interface/router/router';
import type { AppPorts, RouterContext } from '../interface/app-context';
import { createQueryClient } from '../interface/queries/query-client';
import {
  createSessionController,
  type SessionController,
  type SessionRouter,
} from '../interface/session/session-controller';
import { createSessionStore } from '../interface/session/session-store';
import {
  createAuthGateway,
  createInvestmentGateway,
  createQuoteGateway,
  createStatementGateway,
  createWalletGateway,
} from '../infrastructure/gateways';
import { createHttpClient } from '../infrastructure/http/http-client';
import { createBroadcastChannelSessionBroadcast } from '../infrastructure/session/broadcast-channel-session-broadcast';
import { createBrowserSessionStorage } from '../infrastructure/session/browser-session-storage';
import type { QueryClient } from '@tanstack/react-query';

export interface Container {
  readonly router: AppRouter;
  readonly queryClient: QueryClient;
  readonly sessionController: SessionController;
  readonly context: RouterContext;
}

export interface ContainerOptions {
  readonly history?: Parameters<typeof createAppRouter>[0]['history'];
  readonly now?: () => number;
}

/** Composition root: única função que conhece portas e implementações ao mesmo tempo. */
export const buildContainer = ({ history, now = Date.now }: ContainerOptions = {}): Container => {
  const storage = createBrowserSessionStorage();
  const store = createSessionStore(storage, now);
  const http = createHttpClient({ getToken: () => store.getState().token });

  const ports: AppPorts = {
    auth: createAuthGateway(http),
    wallet: createWalletGateway(http),
    quote: createQuoteGateway(http),
    investment: createInvestmentGateway(http),
    statement: createStatementGateway(http),
  };

  // Ligações tardias: as funções abaixo só são chamadas depois de router e sessionController
  // existirem (o QueryClient avisa a sessão de 401; a sessão limpa o QueryClient e navega).
  const getRouter = (): SessionRouter => ({
    pathname: router.state.location.pathname,
    navigate: (navigation) => {
      void router.navigate(navigation);
    },
  });

  const queryClient = createQueryClient({
    onUnauthenticated: (input) => {
      sessionController.handleUnauthenticated(input);
    },
  });
  const sessionController = createSessionController({
    store,
    storage,
    broadcast: createBroadcastChannelSessionBroadcast(),
    queryClient,
    getRouter,
    now,
  });

  const context: RouterContext = { queryClient, sessionController, ports };
  const router = createAppRouter({
    context,
    ...(history === undefined ? {} : { history }),
  });

  return { router, queryClient, sessionController, context };
};
