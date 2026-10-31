import type { ReactNode } from 'react';
import {
  formatBtc,
  formatDate,
  formatMoney,
  formatPercentString,
  formatSignedMoney,
  formatTime,
} from '../../../domain/format';
import type { Investment, Position } from '../../../domain/models';
import {
  directionFromPercentString,
  summarize,
  type Direction,
} from '../../../domain/wallet-summary';
import { notices, positions as labels, states } from '../../i18n/messages';
import { MD_UP, useMediaQuery } from '../layout/use-media-query';
import { Alert, Badge, Cell, Column, Row, Table, TableBody, TableHeader } from '../ui';

const DIRECTION_TEXT: Record<Direction, string> = {
  up: states.up,
  down: states.down,
  flat: states.flat,
};

/** Percentual exatamente como devolvido pela API, com a direção também em texto (FR-029). */
function Variation({ percent }: { percent: string }) {
  const direction = directionFromPercentString(percent);
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {formatPercentString(percent)}
      <Badge variant={direction}>{DIRECTION_TEXT[direction]}</Badge>
    </span>
  );
}

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="tabular-nums">{children}</dd>
    </div>
  );
}

function InvestmentTable({ investments }: { investments: readonly Investment[] }) {
  return (
    <Table caption={labels.caption}>
      <TableHeader>
        <Column isRowHeader>{labels.purchasedAt}</Column>
        <Column>{labels.amountInvested}</Column>
        <Column>{labels.btcAmount}</Column>
        <Column>{labels.purchasePrice}</Column>
        <Column>{labels.variation}</Column>
        <Column>{labels.currentGrossValue}</Column>
      </TableHeader>
      <TableBody>
        {investments.map((investment) => (
          <Row key={investment.id} id={investment.id}>
            <Cell>{formatDate(investment.purchasedAt)}</Cell>
            <Cell>{formatMoney(investment.amountInvested)}</Cell>
            <Cell>{formatBtc(investment.btcAmount)}</Cell>
            <Cell>{formatMoney(investment.purchasePrice)}</Cell>
            <Cell>
              <Variation percent={investment.priceVariationPercent} />
            </Cell>
            <Cell>{formatMoney(investment.currentGrossValue)}</Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  );
}

function InvestmentCards({ investments }: { investments: readonly Investment[] }) {
  return (
    <ul aria-label={labels.caption} className="flex flex-col gap-3">
      {investments.map((investment) => (
        <li key={investment.id} className="rounded-md border border-divider p-3">
          <dl className="flex flex-col gap-1">
            <Item label={labels.purchasedAt}>{formatDate(investment.purchasedAt)}</Item>
            <Item label={labels.amountInvested}>{formatMoney(investment.amountInvested)}</Item>
            <Item label={labels.btcAmount}>{formatBtc(investment.btcAmount)}</Item>
            <Item label={labels.purchasePrice}>{formatMoney(investment.purchasePrice)}</Item>
            <Item label={labels.variation}>
              <Variation percent={investment.priceVariationPercent} />
            </Item>
            <Item label={labels.currentGrossValue}>
              {formatMoney(investment.currentGrossValue)}
            </Item>
          </dl>
        </li>
      ))}
    </ul>
  );
}

/** Rodapé com as somas exatas em centavos; sem percentual (FR-030). */
function PositionTotals({ investments }: { investments: readonly Investment[] }) {
  const summary = summarize(investments);
  if (summary === null) return null;
  return (
    <section aria-label={labels.totals} className="border-t border-border pt-3">
      <dl className="flex flex-col gap-1 font-semibold md:max-w-sm">
        <Item label={labels.totalInvested}>{formatMoney(summary.totalInvested)}</Item>
        <Item label={labels.currentGrossValue}>{formatMoney(summary.currentGrossValue)}</Item>
        <Item label={labels.result}>{formatSignedMoney(summary.result)}</Item>
      </dl>
    </section>
  );
}

export interface PositionListProps {
  readonly position: Position;
  /** A última reconsulta falhou: os valores seguem os da posição anterior, marcados. */
  readonly isStale?: boolean;
}

/**
 * Investimentos ativos na ordem da API (FIFO), com os valores exatamente como devolvidos.
 * Tabela a partir de 768 px e cartões abaixo disso; só a forma visível chega ao leitor de tela.
 */
export function PositionList({ position, isStale = false }: PositionListProps) {
  const isWide = useMediaQuery(MD_UP);
  const { investments, quote } = position;
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {labels.quotedAt(formatTime(quote.quotedAt))}
        {isStale && <Badge variant="stale">{states.stale}</Badge>}
      </p>
      <div aria-hidden={!isWide} className="hidden overflow-x-auto md:block">
        <InvestmentTable investments={investments} />
      </div>
      <div aria-hidden={isWide} className="md:hidden">
        <InvestmentCards investments={investments} />
      </div>
      <PositionTotals investments={investments} />
      <Alert tone="info">
        <p>{notices.spreadExplanation}</p>
      </Alert>
    </div>
  );
}
