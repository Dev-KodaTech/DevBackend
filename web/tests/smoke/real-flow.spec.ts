import type { APIRequestContext, Page } from '@playwright/test';
import { formatBtc, formatMoney } from '../../src/domain/format';
import { btcFromDecimalString } from '../../src/domain/bitcoin-amount';
import { moneyFromDecimalString } from '../../src/domain/money';
import { expect, test } from '../e2e/support/csp-fixture';

// Smoke contra o compose completo (quickstart.md §4), sem MSW: só http://localhost:8080.
// Pré-requisito: gate do trustProxy (tasks.md T138) atendido; senão, não rodar.

const MAILPIT_MESSAGES = 'http://localhost:8025/api/v1/messages?limit=200';
const STATEMENT_CAPTION = 'Movimentações, da mais recente para a mais antiga';
const POSITIONS_CAPTION = 'Investimentos ativos, do mais antigo para o mais recente';

interface StatementEntry {
  readonly type: 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT';
  readonly amount: string;
  readonly btcAmount: string | null;
}

interface MailpitMessage {
  readonly To: readonly { readonly Address: string }[];
}

const balanceStatus = (page: Page) => page.getByRole('banner').getByRole('status');
const amountInput = (page: Page) => page.getByLabel('Valor (R$)');
const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
// Avisos da tela (ex.: "Depósito simulado") também são `role="status"`: filtra pelo título.
const resultCard = (page: Page, title: string) =>
  page.getByRole('main').getByRole('status').filter({ hasText: title });

const money = (text: string): string => {
  const parsed = moneyFromDecimalString(text);
  if (!parsed.isOk) throw new Error(`valor inválido da API: ${text}`);
  return formatMoney(parsed.value);
};

const bitcoins = (text: string): string => {
  const parsed = btcFromDecimalString(text);
  if (!parsed.isOk) throw new Error(`BTC inválido da API: ${text}`);
  return formatBtc(parsed.value);
};

const goTo = async (page: Page, path: string, title: string) => {
  await page.goto(path);
  await expect(heading(page, title)).toBeVisible();
};

const confirmPreview = async (page: Page, dialogName: string, amount: string) => {
  const previewButton = page.getByRole('button', { name: 'Ver prévia' });
  await expect(previewButton).toBeEnabled();
  await amountInput(page).fill(amount);
  await previewButton.click();
  const dialog = page.getByRole('dialog', { name: dialogName });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Confirmar' }).click();
  await expect(dialog).toBeHidden();
};

const messagesTo = async (request: APIRequestContext, email: string): Promise<number> => {
  const response = await request.get(MAILPIT_MESSAGES);
  expect(response.ok(), 'API do Mailpit').toBe(true);
  const { messages } = (await response.json()) as { messages: MailpitMessage[] };
  return messages.filter((m) => m.To.some((to) => to.Address === email)).length;
};

test.describe('smoke — fluxo real pelo nginx', { tag: '@smoke' }, () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('cadastro → depósito → compra → posição → venda → extrato', async ({ page, request }) => {
    test.setTimeout(120_000);
    const email = `smoke-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
    const password = 'Smoke-Teste-123';

    await page.goto('/cadastro');
    await page.getByLabel('Nome').fill('Cliente Smoke');
    await page.getByLabel('E-mail').fill(email);
    await page.getByLabel('Senha', { exact: true }).fill(password);
    await page.getByLabel('Confirme a senha').fill(password);
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(heading(page, 'Dashboard')).toBeVisible();
    await expect(balanceStatus(page)).toContainText('R$ 0,00');

    await goTo(page, '/deposito', 'Depósito');
    await amountInput(page).fill('1.234,56');
    await page.getByRole('button', { name: 'Confirmar depósito' }).click();
    await expect(resultCard(page, 'Depósito realizado')).toBeVisible();
    await expect(balanceStatus(page)).toContainText('R$ 1.234,56');

    await goTo(page, '/compra', 'Compra');
    await confirmPreview(page, 'Prévia da compra', '500,00');
    await expect(resultCard(page, 'Compra realizada')).toBeVisible();
    await expect(balanceStatus(page)).toContainText('R$ 734,56');

    await goTo(page, '/posicao', 'Posição');
    await expect(
      page.getByRole('grid', { name: POSITIONS_CAPTION }).locator('tbody tr'),
    ).toHaveCount(1);

    await goTo(page, '/venda', 'Venda');
    await confirmPreview(page, 'Prévia da venda', '100,00');
    await expect(resultCard(page, 'Venda realizada')).toBeVisible();
    await expect(balanceStatus(page)).toContainText('R$ 834,56');

    await goTo(page, '/extrato', 'Extrato');
    const rows = page.getByRole('grid', { name: STATEMENT_CAPTION }).locator('tbody tr');
    await expect(rows).toHaveCount(4);

    // O token só é lido aqui, no teste, para conferir a tela contra a API real.
    const token = await page.evaluate(
      () => (JSON.parse(sessionStorage.getItem('session') ?? '{}') as { token?: string }).token,
    );
    expect(token, 'sessão na aba').toBeTruthy();
    const statement = await page.request.get('/v1/statement', {
      headers: { Authorization: `Bearer ${token ?? ''}` },
    });
    expect(statement.status()).toBe(200);
    const { entries } = (await statement.json()) as { entries: StatementEntry[] };
    expect(entries).toHaveLength(4);
    // A API devolve `occurredAt ASC, id ASC`; a tela mostra da mais recente para a mais antiga.
    for (const [index, entry] of entries.toReversed().entries()) {
      const row = rows.nth(index);
      await expect(row).toContainText(money(entry.amount));
      if (entry.btcAmount !== null) await expect(row).toContainText(bitcoins(entry.btcAmount));
    }

    await expect.poll(() => messagesTo(request, email), { timeout: 30_000 }).toBe(3);
  });
});
