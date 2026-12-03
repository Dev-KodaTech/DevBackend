import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useForm } from 'react-hook-form';
import type { ApiError } from '../../../application/api-error';
import type { RegisterInput } from '../../../application/ports';
import { registerAndLogin } from '../../../application/use-cases/register-and-login';
import type { LoginSession } from '../../../domain/models';
import { err, ok, type Result } from '../../../domain/result';
import { useAppPorts, useSessionController } from '../../app-context';
import { AuthLayout } from '../../components/layout/auth-layout';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { Link } from '../../components/ui/link';
import { fieldMessageFor, linkFor, messageFor } from '../../errors/api-error-messages';
import { FormTextField } from '../../forms/form-text-field';
import { registerSchema } from '../../forms/register-schema';
import { actions, auth, authLinks, fields, screenTitles } from '../../i18n/messages';
import { toMutationFn } from '../../queries/result-bridge';

const FORM_FIELDS = ['name', 'email', 'password'] as const;

type FormField = (typeof FORM_FIELDS)[number];

const isFormField = (field: string): field is FormField =>
  (FORM_FIELDS as readonly string[]).includes(field);

/** Erros da API exibidos acima do botão; os de campo conhecido ficam junto ao campo. */
const formLevelError = (error: ApiError | null): ApiError | null => {
  if (error?.kind !== 'ValidationFailed') return error;
  return error.fields.every(({ field }) => isFormField(field)) ? null : error;
};

export default function RegisterScreen() {
  usePageTitle(screenTitles.register);
  const navigate = useNavigate();
  const ports = useAppPorts();
  const sessionController = useSessionController();

  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', password: '', passwordConfirmation: '' },
  });

  const register = useMutation({
    mutationFn: toMutationFn(
      async (values: RegisterInput): Promise<Result<LoginSession | null, ApiError>> => {
        const result = await registerAndLogin(ports, values);
        if (result.isOk) return ok(result.value.session);
        // Conta criada, mas o login automático falhou: não é erro do formulário.
        return result.error.kind === 'LoginAfterRegisterFailed' ? ok(null) : err(result.error);
      },
    ),
    onSuccess: (session: LoginSession | null) => {
      if (session === null) {
        void navigate({ to: '/login', search: { reason: 'account-created' }, replace: true });
        return;
      }
      sessionController.login(session);
      void navigate({ to: '/', replace: true });
    },
    onError: (error) => {
      if (error.kind !== 'ValidationFailed') return;
      for (const { field } of error.fields) {
        if (isFormField(field)) setError(field, { message: fieldMessageFor(field) });
      }
    },
  });

  const apiError = formLevelError(register.error);
  const apiErrorLink = apiError === null ? null : linkFor(apiError.kind);
  const hasFieldErrors = Object.keys(formState.errors).length > 0;

  return (
    <AuthLayout
      title={screenTitles.register}
      description={auth.registerDescription}
      footer={
        <p>
          <span className="text-muted">{authLinks.hasAccount}</span>{' '}
          <Link to="/login" className="font-semibold">
            {actions.login}
          </Link>
        </p>
      }
    >
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          void handleSubmit(({ name, email, password }) => {
            register.mutate({ name, email, password });
          })(event);
        }}
      >
        <FormTextField control={control} name="name" label={fields.name} autoComplete="name" />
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
          autoComplete="new-password"
          description={auth.passwordHint}
        />
        <FormTextField
          control={control}
          name="passwordConfirmation"
          label={fields.passwordConfirmation}
          type="password"
          autoComplete="new-password"
        />
        {apiError !== null && (
          <Alert tone="error">
            <p>{messageFor(apiError)}</p>
            {apiErrorLink !== null && (
              <Link to={apiErrorLink.to} className="underline">
                {apiErrorLink.label}
              </Link>
            )}
          </Alert>
        )}
        <Button
          type="submit"
          size="lg"
          isDisabled={hasFieldErrors || register.isPending}
          className="mt-2 w-full"
        >
          {actions.register}
        </Button>
      </form>
    </AuthLayout>
  );
}
