import { ChartOrTable } from '../../components/blocks/chart-or-table';
import { DailyVolume } from '../../components/blocks/daily-volume';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { market, screenTitles } from '../../i18n/messages';

/**
 * Mercado em três blocos independentes (US9): cotação, histórico de 24 h e volume do dia, cada
 * um com as próprias queries, reconsultadas ao abrir a tela e pelo respectivo "Atualizar".
 */
export default function MarketScreen() {
  usePageTitle(screenTitles.market);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{screenTitles.market}</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ScreenBlock title={market.sections.quote}>
          <QuotePanel mode="both" />
        </ScreenBlock>
        <ScreenBlock title={market.sections.dailyVolume}>
          <DailyVolume />
        </ScreenBlock>
        <div className="md:col-span-2">
          <ScreenBlock title={market.sections.chart}>
            <ChartOrTable />
          </ScreenBlock>
        </div>
      </div>
    </div>
  );
}
