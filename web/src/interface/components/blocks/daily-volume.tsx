import { formatBtc, formatCivilDate } from '../../../domain/format';
import { blockNames, dashboard } from '../../i18n/messages';
import { useDailyVolume } from '../../queries/use-daily-volume';
import { BlockError } from '../feedback/block-error';
import { LoadingState } from '../feedback/loading-state';
import { Button } from '../ui/button';
import { RefreshIcon } from '../ui/icons';

const labels = dashboard.dailyVolume;

/** BTC comprado e vendido na plataforma no dia civil devolvido pela API. */
export function DailyVolume() {
  const { state, refresh } = useDailyVolume();

  if (state.status === 'loading') return <LoadingState blockName={blockNames.dailyVolume} />;
  if (state.status === 'unavailable') {
    return <BlockError error={state.error} blockName={blockNames.dailyVolume} onRetry={refresh} />;
  }

  const { date, btcBought, btcSold } = state.data;
  return (
    <div className="flex flex-col gap-3">
      {state.status === 'stale' && (
        <BlockError error={state.error} blockName={blockNames.dailyVolume} onRetry={refresh} />
      )}
      <p className="text-sm text-muted">{labels.on(formatCivilDate(date))}</p>
      <ul className="grid grid-cols-1 gap-3 font-medium tabular-nums min-[420px]:grid-cols-2">
        <li className="rounded-lg bg-surface p-3">{labels.bought(formatBtc(btcBought))}</li>
        <li className="rounded-lg bg-surface p-3">{labels.sold(formatBtc(btcSold))}</li>
      </ul>
      <Button variant="secondary" className="self-start" onPress={refresh}>
        <RefreshIcon />
        {labels.refresh}
      </Button>
    </div>
  );
}
