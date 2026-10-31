import { useId, type ReactNode } from 'react';
import { ChartOrTable } from '../../components/blocks/chart-or-table';
import { DailyVolume } from '../../components/blocks/daily-volume';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { RecentEntries } from '../../components/blocks/recent-entries';
import { WalletSummary } from '../../components/blocks/wallet-summary';
import { usePageTitle } from '../../components/layout/use-page-title';
import { dashboard, screenTitles } from '../../i18n/messages';

function Block({ title, children }: { title: string; children: ReactNode }) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-col gap-3 rounded-lg border border-divider p-4"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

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
        <Block title={dashboard.sections.summary}>
          <WalletSummary />
        </Block>
        <Block title={dashboard.sections.chart}>
          <QuotePanel mode="both" />
          <ChartOrTable />
        </Block>
        <Block title={dashboard.sections.dailyVolume}>
          <DailyVolume />
        </Block>
        <Block title={dashboard.sections.recentEntries}>
          <RecentEntries />
        </Block>
      </div>
    </div>
  );
}
