import type { QueryClient } from '@tanstack/react-query';
import { useRouteContext } from '@tanstack/react-router';
import type {
  AuthGateway,
  InvestmentGateway,
  QuoteGateway,
  StatementGateway,
  WalletGateway,
} from '../application/ports';
import type { SessionController } from './session/session-controller';

/** Portas disponíveis às telas; a implementação é escolhida em src/main (interface ≠ infraestrutura). */
export interface AppPorts {
  readonly auth: AuthGateway;
  readonly wallet: WalletGateway;
  readonly quote: QuoteGateway;
  readonly investment: InvestmentGateway;
  readonly statement: StatementGateway;
}

/** Contexto da rota raiz, injetado pelo composition root. */
export interface RouterContext {
  readonly queryClient: QueryClient;
  readonly sessionController: SessionController;
  readonly ports: AppPorts;
}

export const useAppPorts = (): AppPorts => useRouteContext({ from: '__root__' }).ports;

export const useSessionController = (): SessionController =>
  useRouteContext({ from: '__root__' }).sessionController;
