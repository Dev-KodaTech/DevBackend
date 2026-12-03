import { usePageTitle } from '../../components/layout/use-page-title';
import { Link } from '../../components/ui/link';
import { useSessionController } from '../../app-context';
import { actions, errorScreens, screenTitles } from '../../i18n/messages';

export function NotFoundScreen() {
  usePageTitle(screenTitles.notFound);
  const isAuthenticated = useSessionController().isActive();
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-semibold">{screenTitles.notFound}</h1>
      <p>{errorScreens.notFoundMessage}</p>
      {isAuthenticated ? (
        <Link to="/">{actions.goToDashboard}</Link>
      ) : (
        <Link to="/login">{actions.goToLogin}</Link>
      )}
    </main>
  );
}
