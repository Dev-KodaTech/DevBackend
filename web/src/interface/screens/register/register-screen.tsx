import { usePageTitle } from '../../components/layout/use-page-title';
import { screenTitles } from '../../i18n/messages';

// Esqueleto: o conteúdo é implementado na fase da user story correspondente.
export default function RegisterScreen() {
  usePageTitle(screenTitles.register);
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-semibold">{screenTitles.register}</h1>
    </main>
  );
}
