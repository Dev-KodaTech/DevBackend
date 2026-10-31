import { ChartOrTable } from '../../components/blocks/chart-or-table';
import { DailyVolume } from '../../components/blocks/daily-volume';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { RecentEntries } from '../../components/blocks/recent-entries';
import { WalletSummary } from '../../components/blocks/wallet-summary';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { dashboard, screenTitles } from '../../i18n/messages';

/**
 * Visão geral em quatro blocos independentes (US2): cada um usa as próprias queries, de modo
 * que carregar, falhar ou tentar de novo em um não afeta os demais.
 */
export default function DashboardScreen() {
  usePageTitle(screenTitles.dashboard);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{screenTitles.dashboard}</h1>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ScreenBlock title={dashboard.sections.summary}>
          <WalletSummary />
        </ScreenBlock>
        <ScreenBlock title={dashboard.sections.chart}>
          <QuotePanel mode="both" />
          <ChartOrTable />
        </ScreenBlock>
        <ScreenBlock title={dashboard.sections.dailyVolume}>
          <DailyVolume />
        </ScreenBlock>
        <ScreenBlock title={dashboard.sections.recentEntries}>
          <RecentEntries />
        </ScreenBlock>
      </div>
    </div>
  );
}
