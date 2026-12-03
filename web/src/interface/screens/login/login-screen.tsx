import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import type { LoginSession } from '../../../domain/models';
import { useAppPorts, useSessionController } from '../../app-context';
import { AuthLayout } from '../../components/layout/auth-layout';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Link } from '../../components/ui/link';
import { messageFor } from '../../errors/api-error-messages';
import { FormTextField } from '../../forms/form-text-field';
import { loginSchema, type LoginValues } from '../../forms/login-schema';
import {
  actions,
  auth,
  authLinks,
  fields,
  screenTitles,
  sessionReasons,
} from '../../i18n/messages';
import { toMutationFn } from '../../queries/result-bridge';
import { OPERATION_PATHS, type ProtectedPath } from '../../router/protected-paths';

const isOperationPath = (path: ProtectedPath): boolean =>
  (OPERATION_PATHS as readonly ProtectedPath[]).includes(path);

export default function LoginScreen() {
  usePageTitle(screenTitles.login);
  const search = useSearch({ from: '/login' });
  const redirect = search.redirect ?? '/';
  const { reason } = search;
  const navigate = useNavigate();
  const ports = useAppPorts();
  const sessionController = useSessionController();

  const { control, handleSubmit } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const login = useMutation({
    mutationFn: toMutationFn((values: LoginValues) => ports.auth.login(values)),
    onSuccess: (session: LoginSession) => {
      sessionController.login(session);
      // Operação financeira interrompida pela expiração: a tela de destino pede conferência.
      const notice =
        reason === 'expired-during-operation' && isOperationPath(redirect)
          ? ({ notice: 'verify-operation' } as const)
          : {};
      void navigate({ to: redirect, search: notice, replace: true });
    },
  });

  return (
    <AuthLayout
      title={screenTitles.login}
      description={auth.loginDescription}
      notice={
        reason === undefined ? undefined : (
          <Alert tone="info">
            <p>{sessionReasons[reason]}</p>
          </Alert>
        )
      }
      footer={
        <p>
          <span className="text-muted">{authLinks.noAccount}</span>{' '}
          <Link to="/cadastro" className="font-semibold">
            {actions.register}
          </Link>
        </p>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void handleSubmit((values) => {
            login.mutate(values);
          })(event);
        }}
      >
        <FormTextField
          control={control}
          name="email"
          label={fields.email}
          type="email"
          autoComplete="email"
        />
        <FormTextField
          control={control}
          name="password"
          label={fields.password}
          type="password"
          autoComplete="current-password"
        />
        {/* Credenciais inválidas: mensagem única, sem indicar qual campo errou (FR-006). */}
        {login.error !== null && (
          <Alert tone="error">
            <p>{messageFor(login.error)}</p>
          </Alert>
        )}
        <Button type="submit" size="lg" isDisabled={login.isPending} className="mt-2 w-full">
          {actions.login}
        </Button>
      </form>
    </AuthLayout>
  );
}
