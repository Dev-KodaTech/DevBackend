import { usePageTitle } from '../../components/layout/use-page-title';
import { Alert } from '../../components/ui/alert';
import { Button } from '../../components/ui/button';
import { actions, errorScreens, screenTitles } from '../../i18n/messages';

/** Última barreira (ex.: chunk que não carregou): recarregar ou voltar ao login. */
export function RootErrorScreen() {
  usePageTitle(screenTitles.routeError);
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-semibold">{screenTitles.routeError}</h1>
      <Alert tone="error">
        <p>{errorScreens.rootErrorMessage}</p>
      </Alert>
      <Button
        className="self-start"
        onPress={() => {
          window.location.reload();
        }}
      >
        {actions.reload}
      </Button>
      {/* Link nativo: a última barreira não depende do roteador estar íntegro. */}
      <a href="/login" className="text-(--color-current) underline">
        {actions.goToLogin}
      </a>
    </main>
  );
}
