import { PositionList } from '../../components/blocks/position-list';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
import { LoadingState } from '../../components/feedback/loading-state';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Button } from '../../components/ui';
import { actions, blockNames, positions, screenTitles, states } from '../../i18n/messages';
import { usePositions } from '../../queries/use-positions';

/** Posição da API; cada cotação nova a reconsulta (query-client.ts, FR-033). */
function PositionBlock() {
  const { state, refresh } = usePositions();
  switch (state.status) {
    case 'loading':
      return <LoadingState blockName={blockNames.positions} />;
    case 'unavailable':
      return <BlockError error={state.error} blockName={blockNames.positions} onRetry={refresh} />;
    case 'current':
    case 'stale':
      if (state.data.investments.length === 0) {
        return (
          <EmptyState
            message={states.noInvestments}
            link={{ to: '/compra', label: positions.buyInvite }}
          />
        );
      }
      // Com a reconsulta falhando, linhas e rodapé seguem os da última posição, marcados.
      return (
        <div className="flex flex-col gap-2">
          <PositionList position={state.data} isStale={state.status === 'stale'} />
          {state.status === 'stale' && (
            <Button variant="secondary" className="self-start" onPress={refresh}>
              {actions.retryBlock(blockNames.positions)}
            </Button>
          )}
        </div>
      );
  }
}

export default function PositionsScreen() {
  usePageTitle(screenTitles.positions);
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{screenTitles.positions}</h1>
      <QuotePanel mode="buy" />
      <PositionBlock />
    </div>
  );
}
