import { lazy, Suspense, useState } from 'react';
import { ToggleButton } from 'react-aria-components';
import { actions, blockNames, dashboard, states } from '../../i18n/messages';
import { useQuoteHistory } from '../../queries/use-quote-history';
import { BlockError } from '../feedback/block-error';
import { LoadingState } from '../feedback/loading-state';
import { Button } from '../ui/button';
import { ChartIcon, RefreshIcon } from '../ui/icons';
import { SEGMENT_GROUP, SEGMENT_TOGGLE } from '../ui/class-names';
import { QuoteTable } from './quote-table';

// Recharts fica fora do chunk inicial (SC-008).
const QuoteChart = lazy(() => import('./quote-chart'));

type View = 'chart' | 'table';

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
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-divider bg-surface px-4 py-8 text-center text-sm text-muted">
          <ChartIcon className="size-7" />
          <p>{states.noHistory}</p>
        </div>
      ) : (
        <>
          <div role="group" aria-label={dashboard.chart.viewLabel} className={SEGMENT_GROUP}>
            <ToggleButton
              className={SEGMENT_TOGGLE}
              isSelected={view === 'chart'}
              onChange={() => {
                setView('chart');
              }}
            >
              {actions.showChart}
            </ToggleButton>
            <ToggleButton
              className={SEGMENT_TOGGLE}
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
        <RefreshIcon />
        {dashboard.chart.refresh}
      </Button>
    </div>
  );
}
