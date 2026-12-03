import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { formatMoney, formatTime } from '../../../domain/format';
import type { HistoryPoint } from '../../../domain/models';
import { buildSlots, toChartPoints, type ChartPoint } from '../../../domain/quote-history-grid';
import { dashboard } from '../../i18n/messages';

const labels = dashboard.chart;

// Só para os rótulos do eixo; valores exibidos com precisão vêm de `source` (formatMoney).
const axisMoney = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  notation: 'compact',
  maximumFractionDigits: 1,
});

function ChartTooltip({ active, payload }: TooltipContentProps) {
  const point = (payload[0]?.payload as ChartPoint | undefined)?.source;
  if (active !== true || point === undefined || point === null) return null;
  return (
    <div className="rounded-md border border-border bg-background p-2 text-sm">
      <p className="font-semibold">{formatTime(point.slotAt)}</p>
      <p>
        {labels.buy}: {formatMoney(point.buyPrice)}
      </p>
      <p>
        {labels.sell}: {formatMoney(point.sellPrice)}
      </p>
    </div>
  );
}

/**
 * Gráfico de 24 h (Recharts, carregado sob demanda): slots sem registro ficam `null` e
 * interrompem as linhas (`connectNulls={false}`), sem interpolação. Cada ponto é lido no
 * tooltip por mouse (hover), toque ou teclado: a camada de acessibilidade do Recharts deixa a
 * superfície focável e move o ponto ativo com as setas (Enter mostra/oculta).
 */
export default function QuoteChart({ points }: { points: readonly HistoryPoint[] }) {
  const data = toChartPoints(buildSlots(points));
  const hasDots = data.length === 1;
  return (
    <figure className="flex flex-col gap-2">
      <div className="h-64 w-full md:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={data}
            accessibilityLayer
            role="img"
            aria-label={labels.chartDescription(data.length)}
            tabIndex={0}
            title={labels.chartLabel}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid stroke="var(--color-divider)" vertical={false} />
            <XAxis
              dataKey="t"
              type="number"
              scale="time"
              domain={['dataMin', 'dataMax']}
              tickFormatter={(t: number) => formatTime(new Date(t))}
              stroke="var(--color-border)"
              minTickGap={24}
            />
            <YAxis
              domain={['auto', 'auto']}
              tickFormatter={(value: number) => axisMoney.format(value)}
              stroke="var(--color-border)"
              width={80}
            />
            <Tooltip content={ChartTooltip} trigger="hover" />
            <Line
              dataKey="buy"
              name={labels.buy}
              type="linear"
              stroke="var(--color-current)"
              strokeWidth={2}
              connectNulls={false}
              dot={hasDots}
              isAnimationActive={false}
            />
            <Line
              dataKey="sell"
              name={labels.sell}
              type="linear"
              stroke="var(--color-primary)"
              strokeWidth={2}
              strokeDasharray="6 4"
              connectNulls={false}
              dot={hasDots}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="flex flex-wrap gap-x-4 text-sm text-muted">
        <span>{labels.legendBuy}</span>
        <span>{labels.legendSell}</span>
      </figcaption>
    </figure>
  );
}
