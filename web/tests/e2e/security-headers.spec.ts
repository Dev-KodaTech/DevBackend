import { expect, test } from './support/csp-fixture';

// Cabeçalhos reais do nginx do compose (docker-compose.e2e.yml), não do Vite.

test.describe('cabeçalhos de segurança do nginx', { tag: '@security' }, () => {
  test('GET / devolve CSP, nosniff, no-referrer e index.html sem cache', async ({ request }) => {
    const response = await request.get('/');
    expect(response.status()).toBe(200);
    const headers = response.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['cache-control']).toBe('no-store');
  });

  test('rota da SPA (/extrato) devolve o index.html', async ({ request }) => {
    const response = await request.get('/extrato');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(await response.text()).toContain('<div id="root">');
  });

  test('assets com hash são imutáveis e mantêm os cabeçalhos de segurança', async ({ request }) => {
    const html = await (await request.get('/')).text();
    const asset = /src="(\/assets\/[^"]+\.js)"/.exec(html)?.[1];
    expect(asset, 'script do entry no index.html').toBeDefined();
    const response = await request.get(asset ?? '');
    expect(response.status()).toBe(200);
    expect(response.headers()['cache-control']).toContain('public, immutable');
    expect(response.headers()['content-security-policy']).toContain("default-src 'self'");
  });

  test('a página inicial carrega sem violação de CSP', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });
});
