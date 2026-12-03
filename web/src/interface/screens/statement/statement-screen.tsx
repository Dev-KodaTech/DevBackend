import { useNavigate, useSearch } from '@tanstack/react-router';
import { useState } from 'react';
import { ToggleButton } from 'react-aria-components';
import type { StatementFilter as Filter } from '../../../application/ports';
import { formatCivilDate, formatMoney } from '../../../domain/format';
import {
  isValidCivilDate,
  STATEMENT_ENTRY_TYPES,
  type Statement,
  type StatementEntry,
  type StatementEntryType,
} from '../../../domain/models';
import { totalsByType } from '../../../domain/statement-summary';
import { sortNewestFirst } from '../../../domain/statement-order';
import { EntryTypeIcon } from '../../components/blocks/entry-type-icon';
import { StatementFilter } from '../../components/blocks/statement-filter';
import { StatementList } from '../../components/blocks/statement-list';
import { BlockError } from '../../components/feedback/block-error';
import { EmptyState } from '../../components/feedback/empty-state';
import { LoadingState } from '../../components/feedback/loading-state';
import { PageHeader } from '../../components/layout/page-header';
import { ScreenBlock } from '../../components/layout/screen-block';
import { usePageTitle } from '../../components/layout/use-page-title';
import { Badge } from '../../components/ui/badge';
import { Button } from '../../components/ui/button';
import { cx } from '../../components/ui/class-names';
import { FOCUS_RING } from '../../components/ui/class-names';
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

/** Quantidade e soma de cada tipo no período consultado. */
function StatementTotals({ entries }: { entries: readonly StatementEntry[] }) {
  const totals = totalsByType(entries);
  return (
    <section
      aria-label={statement.totals}
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {STATEMENT_ENTRY_TYPES.map((type) => (
        <div
          key={type}
          className="flex items-center gap-3 rounded-xl border border-divider bg-background p-4 shadow-xs"
        >
          <EntryTypeIcon type={type} />
          <p className="flex min-w-0 flex-col">
            <span className="text-sm text-muted">
              {statement.typeTotal(statement.typePlural[type], totals[type].count)}
            </span>
            <span className="text-lg font-semibold tracking-tight tabular-nums">
              {formatMoney(totals[type].amount)}
            </span>
          </p>
        </div>
      ))}
    </section>
  );
}

type TypeFilter = StatementEntryType | 'ALL';

const TYPE_CHIP = cx(
  'inline-flex min-h-11 items-center rounded-full border border-border bg-background px-4 text-sm font-semibold text-foreground',
  'data-hovered:bg-surface data-selected:border-foreground data-selected:bg-foreground data-selected:text-background',
  FOCUS_RING,
);

/** Filtra só a lista já carregada do período; não refaz a consulta. */
function TypeFilterChips({
  value,
  total,
  onChange,
}: {
  value: TypeFilter;
  total: number;
  onChange: (value: TypeFilter) => void;
}) {
  const options: readonly { id: TypeFilter; label: string }[] = [
    { id: 'ALL', label: statement.allTypes(total) },
    ...STATEMENT_ENTRY_TYPES.map((type) => ({ id: type, label: statement.typePlural[type] })),
  ];
  return (
    <div role="group" aria-label={statement.typeFilter} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ToggleButton
          key={option.id}
          className={TYPE_CHIP}
          isSelected={value === option.id}
          onChange={() => {
            onChange(option.id);
          }}
        >
          {option.label}
        </ToggleButton>
      ))}
    </div>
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
    case 'stale':
      return <EntriesContent state={state} onRetry={onRetry} />;
  }
}

function EntriesContent({
  state,
  onRetry,
}: {
  state: Extract<BlockState<Statement>, { status: 'current' | 'stale' }>;
  onRetry: () => void;
}) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  // Intervalo inválido é mostrado junto ao filtro; a lista anterior segue com seu período.
  const isRangeError = state.status === 'stale' && state.error.kind === 'InvalidDateRange';
  const isStale = state.status === 'stale' && !isRangeError;
  const entries = sortNewestFirst(state.data.entries);
  const visible =
    typeFilter === 'ALL' ? entries : entries.filter((entry) => entry.type === typeFilter);
  return (
    <>
      {entries.length > 0 && <StatementTotals entries={entries} />}
      <ScreenBlock
        title={statement.entriesTitle}
        headerAside={
          entries.length > 0 ? (
            <TypeFilterChips value={typeFilter} total={entries.length} onChange={setTypeFilter} />
          ) : undefined
        }
      >
        <Period data={state.data} isStale={isStale} />
        {entries.length === 0 ? (
          <EmptyState message={statement.noEntries} />
        ) : visible.length === 0 ? (
          <EmptyState message={statement.noEntriesOfType} />
        ) : (
          <StatementList entries={visible} />
        )}
        {isStale && (
          <Button variant="secondary" className="self-start" onPress={onRetry}>
            {actions.retryBlock(blockNames.statement)}
          </Button>
        )}
      </ScreenBlock>
    </>
  );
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
    <div className="flex flex-col gap-6">
      <PageHeader title={screenTitles.statement} description={statement.description} />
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
