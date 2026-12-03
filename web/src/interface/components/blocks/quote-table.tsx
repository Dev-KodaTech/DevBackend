import { formatDate, formatMoney, formatTime } from '../../../domain/format';
import type { HistoryPoint } from '../../../domain/models';
import { toTableRows } from '../../../domain/quote-history-grid';
import { dashboard, states } from '../../i18n/messages';
import { Cell, Column, Row, Table, TableBody, TableHeader } from '../ui/table';

const labels = dashboard.chart;

/** `13:10 de 30/10`. */
const slotLabel = (instant: Date): string =>
  labels.timeOnDate(formatTime(instant), formatDate(instant).slice(0, 5));

/** Alternativa acessível ao gráfico: um ponto por linha e as lacunas como linhas próprias. */
export function QuoteTable({ points }: { points: readonly HistoryPoint[] }) {
  const rows = toTableRows(points);
  return (
    <Table caption={labels.tableCaption}>
      <TableHeader>
        <Column isRowHeader>{labels.time}</Column>
        <Column align="end">{labels.buy}</Column>
        <Column align="end">{labels.sell}</Column>
      </TableHeader>
      <TableBody>
        {rows.map((row) =>
          row.kind === 'point' ? (
            <Row key={row.point.slotAt.toISOString()} id={row.point.slotAt.toISOString()}>
              <Cell>{slotLabel(row.point.slotAt)}</Cell>
              <Cell align="end">{formatMoney(row.point.buyPrice)}</Cell>
              <Cell align="end">{formatMoney(row.point.sellPrice)}</Cell>
            </Row>
          ) : (
            <Row key={`gap-${row.from.toISOString()}`} id={`gap-${row.from.toISOString()}`}>
              <Cell colSpan={3}>{states.gapBetween(formatTime(row.from), formatTime(row.to))}</Cell>
            </Row>
          ),
        )}
      </TableBody>
    </Table>
  );
}
