import { playwright } from '@vitest/browser-playwright';
import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      projects: [
        {
          test: {
            name: 'unit',
            include: ['tests/unit/**/*.test.ts', 'tests/contract/**/*.test.ts'],
            environment: 'node',
          },
        },
        {
          extends: true,
          publicDir: 'tests/public',
          // Recharts só é importado sob demanda; pré-otimizado evita o reload do Vite no meio
          // da execução (e a cópia duplicada do React que ele causa).
          optimizeDeps: { include: ['recharts'] },
          test: {
            name: 'component',
            include: ['tests/component/**/*.test.tsx'],
            setupFiles: ['tests/component/setup.ts'],
            browser: {
              enabled: true,
              provider: playwright(),
              headless: true,
              instances: [{ browser: 'chromium' }],
            },
          },
        },
        {
          test: {
            name: 'build',
            include: ['tests/build/**/*.test.ts'],
            environment: 'node',
          },
        },
      ],
    },
  }),
);
