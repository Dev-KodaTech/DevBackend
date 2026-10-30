import { defineNetworkFixture, type NetworkFixture } from '@msw/playwright';
import type { AnyHandler } from 'msw';
import { handlers as defaultHandlers } from '../../msw/handlers';
import { test as cspTest } from './csp-fixture';

// API simulada no E2E: os mesmos handlers dos testes de componente, roteados por page.route
// (@msw/playwright 0.7.0), sem service worker no build servido pelo nginx.

interface NetworkFixtures {
  handlers: AnyHandler[];
  network: NetworkFixture;
}

export const test = cspTest.extend<NetworkFixtures>({
  handlers: [defaultHandlers, { option: true }],
  network: [
    async ({ context, handlers }, use) => {
      const network = defineNetworkFixture({ context, handlers });
      await network.enable();
      await use(network);
      await network.disable();
    },
    { auto: true },
  ],
});

/** Aplica cenários nomeados (tests/msw/scenarios.ts) sobre os handlers padrão. */
export const useScenario = (network: NetworkFixture, ...scenarios: AnyHandler[][]): void => {
  network.use(...scenarios.flat());
};

export { expect } from './csp-fixture';
