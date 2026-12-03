import { PositionList } from '../../components/blocks/position-list';
import { QuotePanel } from '../../components/blocks/quote-panel';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
import { LoadingState } from '../../components/feedback/loading-state';
import { PageHeader } from '../../components/layout/page-header';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Button } from '../../components/ui/button';
import { ButtonLink } from '../../components/ui/button-link';
import {
  actions,
  blockNames,
  dashboard,
  market,
  positions,
  screenTitles,
  states,
} from '../../i18n/messages';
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
        <div className="flex flex-col gap-3">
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
    <div className="flex flex-col gap-6">
      <PageHeader title={screenTitles.positions} description={positions.description}>
        <div className="flex flex-wrap gap-2">
          <ButtonLink to="/venda" variant="secondary">
            {dashboard.quickActions.sell}
          </ButtonLink>
          <ButtonLink to="/compra">{dashboard.quickActions.buy}</ButtonLink>
        </div>
      </PageHeader>
      {/* A cotação fica sempre no mesmo lugar da árvore: remontá-la refaria a consulta. */}
      <ScreenBlock title={market.sections.quote}>
        <QuotePanel mode="buy" inline />
      </ScreenBlock>
      <PositionBlock />
    </div>
  );
}
