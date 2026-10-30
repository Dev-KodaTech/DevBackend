import '../../src/interface/theme/tokens.css';
import { afterEach, beforeAll, beforeEach } from 'vitest';
import { cleanup } from 'vitest-browser-react';
import { resetRequestLog } from '../msw/scenarios';
import { worker } from './support/worker';

beforeAll(async () => {
  await worker.start({
    quiet: true,
    // Só chamadas à API precisam de handler; módulos e assets do Vite seguem para a rede.
    onUnhandledFrame({ frame, defaults }) {
      const request = (frame.data as { request?: Request } | undefined)?.request;
      if (request !== undefined && new URL(request.url).pathname.startsWith('/v1/')) {
        defaults.error();
      }
    },
  });
});

beforeEach(() => {
  resetRequestLog();
  sessionStorage.clear();
});

afterEach(async () => {
  await cleanup();
  worker.resetHandlers();
  sessionStorage.clear();
});
