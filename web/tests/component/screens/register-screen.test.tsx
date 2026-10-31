import { describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import type { RenderResult } from 'vitest-browser-react';
import { CREDENTIALS } from '../../msw/fixtures';
import { countRequests, requestLog, scenarios } from '../../msw/scenarios';
import { renderWithProviders } from '../support/render';

interface RegisterValues {
  readonly name: string;
  readonly email: string;
  readonly password: string;
  readonly passwordConfirmation: string;
}

const VALID: RegisterValues = { ...CREDENTIALS, passwordConfirmation: CREDENTIALS.password };

const fields = (screen: RenderResult) => ({
  name: screen.getByLabelText('Nome'),
  email: screen.getByLabelText('E-mail'),
  password: screen.getByLabelText('Senha', { exact: true }),
  passwordConfirmation: screen.getByLabelText('Confirme a senha'),
  submit: screen.getByRole('button', { name: 'Criar conta' }),
});

const fillForm = async (screen: RenderResult, values: Partial<RegisterValues> = {}) => {
  const { name, email, password, passwordConfirmation } = fields(screen);
  const all = { ...VALID, ...values };
  await userEvent.fill(name, all.name);
  await userEvent.fill(email, all.email);
  await userEvent.fill(password, all.password);
  await userEvent.fill(passwordConfirmation, all.passwordConfirmation);
};

const renderRegister = (options: Parameters<typeof renderWithProviders>[1] = {}) =>
  renderWithProviders(null, { initialPath: '/cadastro', ...options });

describe('RegisterScreen — validação de formato', () => {
  it.each<[string, Partial<RegisterValues>, string]>([
    ['nome vazio', { name: ' ' }, 'Informe seu nome'],
    ['nome com 121 caracteres', { name: 'a'.repeat(121) }, 'O nome pode ter até 120 caracteres'],
    ['e-mail inválido', { email: 'ana@' }, 'Informe um e-mail válido'],
    [
      'senha com 7 caracteres',
      { password: 'a'.repeat(7), passwordConfirmation: 'a'.repeat(7) },
      'A senha deve ter ao menos 8 caracteres',
    ],
    [
      'senha com 129 caracteres',
      { password: 'a'.repeat(129), passwordConfirmation: 'a'.repeat(129) },
      'A senha pode ter até 128 caracteres',
    ],
    ['confirmação diferente', { passwordConfirmation: 'outra-senha' }, 'As senhas não conferem'],
  ])(
    '%s → erro junto ao campo, envio bloqueado e nenhuma requisição',
    async (_, values, message) => {
      const { screen } = await renderRegister();
      await fillForm(screen, values);
      await userEvent.tab();
      await expect.element(screen.getByText(message)).toBeVisible();
      await expect.element(fields(screen).submit).toBeDisabled();
      expect(countRequests('POST /v1/accounts')).toBe(0);
    },
  );

  it('enviar o formulário vazio mostra os erros e não faz requisição', async () => {
    const { screen } = await renderRegister();
    await userEvent.click(fields(screen).submit);
    await expect.element(screen.getByText('Informe seu nome')).toBeVisible();
    await expect.element(screen.getByText('Informe um e-mail válido')).toBeVisible();
    await expect.element(fields(screen).name).toHaveFocus();
    await expect.element(fields(screen).submit).toBeDisabled();
    expect(countRequests('POST /v1/accounts')).toBe(0);
  });

  it('erro aparece ao sair do campo, antes do envio', async () => {
    const { screen } = await renderRegister();
    await userEvent.fill(fields(screen).email, 'ana');
    await userEvent.tab();
    await expect.element(screen.getByText('Informe um e-mail válido')).toBeVisible();
    await expect.element(fields(screen).email).toHaveAttribute('aria-invalid', 'true');
    await expect.element(fields(screen).submit).toBeDisabled();
  });

  it('senha e confirmação com autocomplete new-password', async () => {
    const { screen } = await renderRegister();
    const { password, passwordConfirmation } = fields(screen);
    await expect.element(password).toHaveAttribute('autocomplete', 'new-password');
    await expect.element(passwordConfirmation).toHaveAttribute('autocomplete', 'new-password');
  });
});

describe('RegisterScreen — envio', () => {
  it('sucesso → login automático → Dashboard com replace', async () => {
    const { screen, app } = await renderRegister();
    await fillForm(screen);
    await userEvent.click(fields(screen).submit);
    await expect.poll(() => app.router.state.location.pathname).toBe('/');
    await expect
      .element(screen.getByRole('heading', { level: 1, name: 'Dashboard' }))
      .toBeVisible();
    expect(app.sessionController.isActive()).toBe(true);
    expect(app.router.history.length).toBe(1);
    expect(countRequests('POST /v1/accounts')).toBe(1);
    expect(countRequests('POST /v1/auth/login')).toBe(1);
  });

  it('e-mail enviado como digitado (maiúsculas preservadas)', async () => {
    const { screen, app } = await renderRegister();
    await fillForm(screen, { email: 'Ana@Example.com' });
    await userEvent.click(fields(screen).submit);
    await expect.poll(() => app.router.state.location.pathname).toBe('/');
    const accounts = requestLog.find((entry) => entry.route === 'POST /v1/accounts');
    expect(accounts?.body).toEqual({
      name: CREDENTIALS.name,
      email: 'Ana@Example.com',
      password: CREDENTIALS.password,
    });
  });

  it('sucesso + login automático falhando → /login?reason=account-created', async () => {
    const { screen, app } = await renderRegister({ scenarios: scenarios.invalidCredentials() });
    await fillForm(screen);
    await userEvent.click(fields(screen).submit);
    await expect.poll(() => app.router.state.location.pathname).toBe('/login');
    expect(app.router.state.location.search).toMatchObject({ reason: 'account-created' });
    await expect
      .element(screen.getByRole('status'))
      .toHaveTextContent('Conta criada. Entre para continuar.');
    expect(app.sessionController.isActive()).toBe(false);
  });

  it('ValidationFailed(email) da API → mensagem no campo, demais valores preservados', async () => {
    const { screen, app } = await renderRegister({
      scenarios: scenarios.validationFailed('email'),
    });
    await fillForm(screen);
    await userEvent.click(fields(screen).submit);
    const { name, email, password, passwordConfirmation } = fields(screen);
    await expect.element(email).toHaveAttribute('aria-invalid', 'true');
    await expect.element(screen.getByText('Informe um e-mail válido')).toBeVisible();
    await expect.element(name).toHaveValue(VALID.name);
    await expect.element(email).toHaveValue(VALID.email);
    await expect.element(password).toHaveValue(VALID.password);
    await expect.element(passwordConfirmation).toHaveValue(VALID.passwordConfirmation);
    expect(app.router.state.location.pathname).toBe('/cadastro');
  });

  it('EmailAlreadyRegistered → mensagem com link para o Login', async () => {
    const { screen } = await renderRegister({ scenarios: scenarios.emailAlreadyRegistered() });
    await fillForm(screen);
    await userEvent.click(fields(screen).submit);
    const alert = screen.getByRole('alert');
    await expect.element(alert.getByText('Este e-mail já está cadastrado.')).toBeVisible();
    await expect
      .element(alert.getByRole('link', { name: 'Entrar' }))
      .toHaveAttribute('href', '/login');
    expect(countRequests('POST /v1/auth/login')).toBe(0);
  });
});
