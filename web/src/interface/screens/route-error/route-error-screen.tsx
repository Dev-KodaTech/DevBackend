import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { actions, errorScreens, screenTitles } from '../../i18n/messages';

/** Erro de uma rota, exibido dentro do shell; nunca mostra `error.message` (FR-058). */
export function RouteErrorScreen({ reset }: ErrorComponentProps) {
  usePageTitle(screenTitles.routeError);
  const router = useRouter();
  return (
    <section aria-labelledby="erro-titulo" className="flex flex-col gap-4">
      <h1 id="erro-titulo" className="text-2xl font-semibold">
        {screenTitles.routeError}
      </h1>
      <Alert tone="error">
        <p>{errorScreens.routeErrorMessage}</p>
      </Alert>
      <Button
        className="self-start"
        onPress={() => {
          reset();
          void router.invalidate();
        }}
      >
        {actions.retry}
      </Button>
    </section>
  );
}
