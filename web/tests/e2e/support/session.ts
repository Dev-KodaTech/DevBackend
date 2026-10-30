import { expect, type Page } from '@playwright/test';

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

/** Entra pela tela de Login, como o cliente faria. */
export const loginViaUi = async (page: Page, { email, password }: Credentials): Promise<void> => {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Entrar' }).click();
};

/** Nenhuma sessão na aba e o Login à vista. */
export const expectAnonymous = async (page: Page): Promise<void> => {
  await expect(page).toHaveURL(/\/login(\?|$)/);
  expect(await page.evaluate(() => sessionStorage.getItem('session'))).toBeNull();
};
