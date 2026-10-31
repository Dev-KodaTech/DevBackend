import { defineConfig, devices } from '@playwright/test';

const BASE_URL = 'http://localhost:8080';

// O smoke roda contra o compose completo já no ar; só o e2e sobe o nginx com o build local.
const isSmokeOnly = process.argv.some((arg) => /^(--project=)?smoke$/.test(arg));

export default defineConfig({
  reporter: [['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results/',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'e2e',
      testDir: 'tests/e2e',
      testIgnore: 'perf.spec.ts',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      // SC-008 mede tempo: roda depois do e2e, num worker só, sem disputar CPU com outros testes.
      name: 'perf',
      testDir: 'tests/e2e',
      testMatch: 'perf.spec.ts',
      dependencies: ['e2e'],
      workers: 1,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'smoke',
      testDir: 'tests/smoke',
      retries: 0,
      workers: 1,
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: isSmokeOnly
    ? []
    : {
        command:
          'pnpm build && docker compose -f ../docker-compose.yml -f ../docker-compose.e2e.yml up --wait web',
        url: `${BASE_URL}/`,
        reuseExistingServer: !process.env.CI,
      },
});
