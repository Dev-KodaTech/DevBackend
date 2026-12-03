import { ChartOrTable } from '../../components/blocks/chart-or-table';
import { DailyVolume } from '../../components/blocks/daily-volume';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { PageHeader } from '../../components/layout/page-header';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { ButtonLink } from '../../components/ui/button-link';
import { dashboard, market, screenTitles } from '../../i18n/messages';

/**
 * Mercado em três blocos independentes (US9): cotação, histórico de 24 h e volume do dia, cada
 * um com as próprias queries, reconsultadas ao abrir a tela e pelo respectivo "Atualizar".
 * Cotação e volume lado a lado; o gráfico ocupa a largura toda.
 */
export default function MarketScreen() {
  usePageTitle(screenTitles.market);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={screenTitles.market} description={market.description}>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/venda" variant="secondary">
            {dashboard.quickActions.sell}
          </ButtonLink>
          <ButtonLink to="/compra">{dashboard.quickActions.buy}</ButtonLink>
        </div>
      </PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <ScreenBlock title={market.sections.quote}>
          <QuotePanel mode="both" />
        </ScreenBlock>
        <ScreenBlock title={market.sections.dailyVolume}>
          <DailyVolume />
        </ScreenBlock>
      </div>
      <ScreenBlock title={market.sections.chart}>
        <ChartOrTable />
      </ScreenBlock>
    </div>
  );
}
