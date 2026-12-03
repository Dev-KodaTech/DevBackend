import { formatDateTime, formatMoney } from '../../../domain/format';
import type { StatementFilter } from '../../../application/ports';
import { latest, sortNewestFirst } from '../../../domain/statement-order';
import { blockNames, dashboard, entryTypes, states } from '../../i18n/messages';
import { useStatement } from '../../queries/use-statement';
import { BlockError } from '../feedback/block-error';
import { EmptyState } from '../feedback/empty-state';
import { LoadingState } from '../feedback/loading-state';
import { Link } from '../ui/link';
import { EntryTypeIcon } from './entry-type-icon';

const labels = dashboard.recentEntries;

/** Sem filtro: a API aplica o período padrão (últimos 90 dias). */
const NO_FILTER: StatementFilter = {};

const RECENT_COUNT = 5;

/** As 5 movimentações mais recentes, da mais nova para a mais antiga (FR-019). */
export function RecentEntries() {
  const { state, refresh } = useStatement(NO_FILTER);

  if (state.status === 'loading') return <LoadingState blockName={blockNames.recentEntries} />;
  if (state.status === 'unavailable') {
    return (
      <BlockError error={state.error} blockName={blockNames.recentEntries} onRetry={refresh} />
    );
  }

  const entries = latest(sortNewestFirst(state.data.entries), RECENT_COUNT);
  return (
    <div className="flex flex-col gap-2">
      {state.status === 'stale' && (
        <BlockError error={state.error} blockName={blockNames.recentEntries} onRetry={refresh} />
      )}
      {entries.length === 0 ? (
        <EmptyState
          message={states.noEntries90Days}
          link={{ to: '/deposito', label: labels.makeDeposit }}
        />
      ) : (
        <>
          <ul className="flex flex-col divide-y divide-divider">
            {entries.map((entry) => {
              return (
                <li key={entry.id} className="flex items-center gap-3 py-3">
                  <EntryTypeIcon type={entry.type} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="font-semibold">{entryTypes[entry.type]}</span>
                    <span className="text-sm text-muted">{formatDateTime(entry.occurredAt)}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatMoney(entry.amount)}</span>
                </li>
              );
            })}
          </ul>
          <Link to="/extrato" className="self-start">
            {labels.seeStatement}
          </Link>
        </>
      )}
    </div>
  );
}
