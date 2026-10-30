import { usePageTitle } from '../../components/layout/use-page-title';
import { screenTitles } from '../../i18n/messages';

// Esqueleto: o conteúdo é implementado na fase da user story correspondente.
export default function MarketScreen() {
  usePageTitle(screenTitles.market);
  return <h1 className="text-2xl font-semibold">{screenTitles.market}</h1>;
}
