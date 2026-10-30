import { test as base, expect } from '@playwright/test';

// Qualquer violação de CSP falha o teste (research.md §16): mensagens de console/pageerror e
// eventos `securitypolicyviolation` acumulados na página.

const CSP_MESSAGE = /Refused to|Content Security Policy/;

declare global {
  interface Window {
    __cspViolations?: string[];
  }
}

export const test = base.extend<{ cspGuard: void }>({
  cspGuard: [
    async ({ page }, use) => {
      const messages: string[] = [];
      page.on('console', (message) => {
        if (CSP_MESSAGE.test(message.text())) messages.push(message.text());
      });
      page.on('pageerror', (error) => {
        if (CSP_MESSAGE.test(error.message)) messages.push(error.message);
      });
      await page.addInitScript(() => {
        window.__cspViolations = [];
        document.addEventListener('securitypolicyviolation', (event) => {
          window.__cspViolations?.push(`${event.violatedDirective}: ${event.blockedURI}`);
        });
      });

      await use();

      const violations = page.isClosed()
        ? []
        : await page.evaluate(() => window.__cspViolations ?? []).catch(() => []);
      expect([...messages, ...violations], 'violações de CSP').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
