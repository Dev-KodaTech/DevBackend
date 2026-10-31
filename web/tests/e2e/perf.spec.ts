import type { Locator, Page } from '@playwright/test';
import { resetRequestLog } from '../msw/scenarios';
import { expect, test } from './support/msw';

// SC-008: cabeçalho com saldo e primeiro bloco/formulário visíveis em ≤ 2 s, com cache limpo,
// no perfil 150 ms RTT / 1,6 Mbps ↓ / 750 kbps ↑, servido pelo nginx do compose.

const BUDGET_MS = 2_000;

const NETWORK_PROFILE = {
  offline: false,
  latency: 150,
  downloadThroughput: (1.6 * 1_000_000) / 8,
  uploadThroughput: (750 * 1_000) / 8,
};

/** Como achar o primeiro conteúdo no DOM, sem Playwright (avaliado na página). */
interface ContentProbe {
  readonly kind: 'label' | 'region';
  readonly text: string;
}

interface Target {
  readonly name: string;
  readonly path: string;
  readonly probe: ContentProbe;
  readonly firstContent: (page: Page) => Locator;
}

const AMOUNT = 'Valor (R$)';
const SUMMARY = 'Resumo da carteira';

const amountTarget = (name: string, path: string): Target => ({
  name,
  path,
  probe: { kind: 'label', text: AMOUNT },
  firstContent: (page) => page.getByLabel(AMOUNT),
});

const TARGETS: readonly Target[] = [
  {
    name: 'Dashboard',
    path: '/',
    probe: { kind: 'region', text: SUMMARY },
    firstContent: (page) => page.getByRole('region', { name: SUMMARY }),
  },
  amountTarget('Depósito', '/deposito'),
  amountTarget('Compra', '/compra'),
  amountTarget('Venda', '/venda'),
];

const throttle = async (page: Page): Promise<void> => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.clearBrowserCache');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', NETWORK_PROFILE);
};

const seedSession = async (page: Page): Promise<void> => {
  await page.addInitScript(() => {
    sessionStorage.setItem(
      'session',
      JSON.stringify({ token: 'token-de-teste', expiresAt: Date.now() + 30 * 60_000 }),
    );
  });
};

/**
 * Instante (relógio da página, desde o início da navegação do `goto`) em que saldo e primeiro
 * conteúdo estão visíveis, verificado a cada frame. O `waitFor`/`expect` do Playwright fazem
 * polling em intervalos de até 500 ms–1 s e somam IPC, o que distorceria a medição.
 */
const visibleAt = async (page: Page, probe: ContentProbe): Promise<number> => {
  const handle = await page.waitForFunction(
    ({ kind, text }) => {
      const balance = document.querySelector('header [role="status"][aria-busy="false"]');
      if (!balance?.textContent?.includes('R$') || !balance.checkVisibility()) return false;
      const content =
        kind === 'label'
          ? [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === text)
          : [...document.querySelectorAll('section[aria-labelledby]')].find(
              (s) =>
                document.getElementById(s.getAttribute('aria-labelledby') ?? '')?.textContent ===
                text,
            );
      return content?.checkVisibility() === true ? performance.now() : false;
    },
    probe,
    { polling: 'raf', timeout: BUDGET_MS * 3 },
  );
  return Math.round((await handle.jsonValue()) as number);
};

test.beforeEach(() => {
  resetRequestLog();
});

test.describe('desempenho percebido (SC-008)', { tag: '@perf' }, () => {
  for (const { name, path, probe, firstContent } of TARGETS) {
    test(`${name}: saldo e primeiro conteúdo em ≤ ${BUDGET_MS} ms`, async ({ page }) => {
      await seedSession(page);
      await throttle(page);

      await page.goto(path, { waitUntil: 'commit' });
      const elapsed = await visibleAt(page, probe);

      await expect(page.getByRole('banner').getByRole('status')).toContainText('R$');
      await expect(firstContent(page)).toBeVisible();
      test.info().annotations.push({ type: 'tempo (ms)', description: String(elapsed) });
      expect(elapsed, `${name} visível em ${elapsed} ms`).toBeLessThanOrEqual(BUDGET_MS);
    });
  }
});
