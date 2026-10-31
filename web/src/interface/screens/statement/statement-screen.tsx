import { useNavigate, useSearch } from '@tanstack/react-router';
import type { StatementFilter as Filter } from '../../../application/ports';
import { formatCivilDate } from '../../../domain/format';
import { isValidCivilDate, type Statement } from '../../../domain/models';
import { sortNewestFirst } from '../../../domain/statement-order';
import { StatementFilter } from '../../components/blocks/statement-filter';
import { StatementList } from '../../components/blocks/statement-list';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
import { LoadingState } from '../../components/feedback/loading-state';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Badge, Button } from '../../components/ui';
import { messageFor } from '../../errors/api-error-messages';
import { toSearch } from '../../forms/statement-filter-schema';
import { actions, blockNames, screenTitles, statement } from '../../i18n/messages';
import type { BlockState } from '../../queries/block-state';
import { useStatement } from '../../queries/use-statement';

/** `?from=&to=` já validados pela rota (`statementSearch`); ausentes = padrão da API. */
const useAppliedFilter = (): Filter => {
  const { from, to } = useSearch({ strict: false });
  return toSearch({
    from: from !== undefined && isValidCivilDate(from) ? from : undefined,
    to: to !== undefined && isValidCivilDate(to) ? to : undefined,
  });
};

/** Período efetivamente consultado (o da resposta, não o digitado — FR-040). */
function Period({ data, isStale }: { data: Statement; isStale: boolean }) {
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
      {statement.period(formatCivilDate(data.from), formatCivilDate(data.to))}
      {isStale && <Badge variant="stale">{statement.stale}</Badge>}
    </p>
  );
}

interface EntriesBlockProps {
  readonly state: BlockState<Statement>;
  readonly onRetry: () => void;
}

function EntriesBlock({ state, onRetry }: EntriesBlockProps) {
  switch (state.status) {
    case 'loading':
      return <LoadingState blockName={blockNames.statement} />;
    case 'unavailable':
      // Intervalo inválido sem lista anterior: a mensagem já está junto ao filtro.
      if (state.error.kind === 'InvalidDateRange') return null;
      return <BlockError error={state.error} blockName={blockNames.statement} onRetry={onRetry} />;
    case 'current':
    case 'stale': {
      // Intervalo inválido é mostrado junto ao filtro; a lista anterior segue com seu período.
      const isRangeError = state.status === 'stale' && state.error.kind === 'InvalidDateRange';
      const isStale = state.status === 'stale' && !isRangeError;
      const entries = sortNewestFirst(state.data.entries);
      return (
        <div className="flex flex-col gap-3">
          <Period data={state.data} isStale={isStale} />
          {entries.length === 0 ? (
            <EmptyState message={statement.noEntries} />
          ) : (
            <StatementList entries={entries} />
          )}
          {isStale && (
            <Button variant="secondary" className="self-start" onPress={onRetry}>
              {actions.retryBlock(blockNames.statement)}
            </Button>
          )}
        </div>
      );
    }
  }
}

export default function StatementScreen() {
  usePageTitle(screenTitles.statement);
  const applied = useAppliedFilter();
  const navigate = useNavigate();
  const { state, refresh } = useStatement(applied);
  const rangeError =
    state.status !== 'loading' &&
    state.status !== 'current' &&
    state.error.kind === 'InvalidDateRange'
      ? messageFor(state.error)
      : undefined;

  const applyFilter = (filter: Filter): void => {
    void navigate({ to: '/extrato', search: toSearch(filter) });
  };

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">{screenTitles.statement}</h1>
      <StatementFilter
        // Nova URL (deep link, voltar do navegador) → campos com o filtro aplicado.
        key={`${applied.from ?? ''}|${applied.to ?? ''}`}
        applied={applied}
        onApply={applyFilter}
        onClear={() => {
          applyFilter({});
        }}
        errorMessage={rangeError}
      />
      <EntriesBlock state={state} onRetry={refresh} />
    </div>
  );
}
