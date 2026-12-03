import { ChartOrTable } from '../../components/blocks/chart-or-table';
import { DailyVolume } from '../../components/blocks/daily-volume';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { RecentEntries } from '../../components/blocks/recent-entries';
import { WalletSummary } from '../../components/blocks/wallet-summary';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { ButtonLink } from '../../components/ui/button-link';
import { dashboard, screenTitles } from '../../i18n/messages';

/**
 * Visão geral em quatro blocos independentes (US2): cada um usa as próprias queries, de modo
 * que carregar, falhar ou tentar de novo em um não afeta os demais. O resumo da carteira ocupa
 * a largura toda; cotação e volume formam a coluna da esquerda, as movimentações a da direita.
 */
export default function DashboardScreen() {
  usePageTitle(screenTitles.dashboard);
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight">{screenTitles.dashboard}</h1>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/deposito" variant="secondary">
            {dashboard.quickActions.deposit}
          </ButtonLink>
          <ButtonLink to="/venda" variant="secondary">
            {dashboard.quickActions.sell}
          </ButtonLink>
          <ButtonLink to="/compra">{dashboard.quickActions.buy}</ButtonLink>
        </div>
      </div>
      <ScreenBlock title={dashboard.sections.summary}>
        <WalletSummary />
      </ScreenBlock>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <ScreenBlock title={dashboard.sections.chart}>
            <QuotePanel mode="both" />
            <ChartOrTable />
          </ScreenBlock>
          <ScreenBlock title={dashboard.sections.dailyVolume}>
            <DailyVolume />
          </ScreenBlock>
        </div>
        <ScreenBlock title={dashboard.sections.recentEntries}>
          <RecentEntries />
        </ScreenBlock>
      </div>
    </div>
  );
}
