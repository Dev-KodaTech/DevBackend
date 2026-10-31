import { lazy, Suspense, useState } from 'react';
import { ToggleButton } from 'react-aria-components';
import { actions, blockNames, dashboard, states } from '../../i18n/messages';
import { useQuoteHistory } from '../../queries/use-quote-history';
import { BlockError } from '../feedback/block-error';
import { EmptyState } from '../feedback/empty-state';
import { LoadingState } from '../feedback/loading-state';
import { Button, cx } from '../ui';
import { FOCUS_RING } from '../ui/class-names';
import { QuoteTable } from './quote-table';

// Recharts fica fora do chunk inicial (SC-008).
const QuoteChart = lazy(() => import('./quote-chart'));

type View = 'chart' | 'table';

const TOGGLE = cx(
  'inline-flex min-h-11 items-center rounded-md border border-border px-4 font-medium',
  'data-selected:bg-foreground data-selected:text-background',
  FOCUS_RING,
);

/**
 * Histórico de 24 h como gráfico ou tabela; a escolha é feita por dois botões com
 * `aria-pressed`, e o foco permanece no botão acionado.
 */
export function ChartOrTable() {
  const { state, refresh } = useQuoteHistory();
  const [view, setView] = useState<View>('chart');

  if (state.status === 'loading') return <LoadingState blockName={blockNames.chart} />;
  if (state.status === 'unavailable') {
    return <BlockError error={state.error} blockName={blockNames.chart} onRetry={refresh} />;
  }

  const points = state.data;
  return (
    <div className="flex flex-col gap-3">
      {state.status === 'stale' && (
        <BlockError error={state.error} blockName={blockNames.chart} onRetry={refresh} />
      )}
      {points.length === 0 ? (
        <EmptyState message={states.noHistory} />
      ) : (
        <>
          <div role="group" aria-label={dashboard.chart.viewLabel} className="flex flex-wrap gap-2">
            <ToggleButton
              className={TOGGLE}
              isSelected={view === 'chart'}
              onChange={() => {
                setView('chart');
              }}
            >
              {actions.showChart}
            </ToggleButton>
            <ToggleButton
              className={TOGGLE}
              isSelected={view === 'table'}
              onChange={() => {
                setView('table');
              }}
            >
              {actions.showTable}
            </ToggleButton>
          </div>
          {view === 'chart' ? (
            <Suspense fallback={<LoadingState blockName={blockNames.chart} />}>
              <QuoteChart points={points} />
            </Suspense>
          ) : (
            <QuoteTable points={points} />
          )}
        </>
      )}
      <Button variant="secondary" className="self-start" onPress={refresh}>
        {dashboard.chart.refresh}
      </Button>
    </div>
  );
}
