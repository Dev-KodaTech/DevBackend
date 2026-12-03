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
  totalBitcoin,
  type Direction,
} from '../../../domain/wallet-summary';
import { notices, positions as labels, states } from '../../i18n/messages';
import { ScreenBlock } from '../layout/screen-block';
import { MD_UP, useMediaQuery } from '../layout/use-media-query';
import { Alert } from '../ui/alert';
import { Badge } from '../ui/badge';
import { Cell, Column, Row, Table, TableBody, TableHeader } from '../ui/table';
import { cx, TILE } from '../ui/class-names';
import { InfoIcon } from '../ui/icons';

const DIRECTION_TEXT: Record<Direction, string> = {
  up: states.up,
  down: states.down,
  flat: states.flat,
};

const DIRECTION_TONE: Record<Direction, string> = {
  up: 'text-up',
  down: 'text-down',
  flat: '',
};

/** Percentual exatamente como devolvido pela API, com a direção também em texto (FR-029). */
function Variation({ percent }: { percent: string }) {
  const direction = directionFromPercentString(percent);
  return (
    <span className={cx('inline-flex items-center gap-2 font-semibold', DIRECTION_TONE[direction])}>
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
        <Column align="end">{labels.amountInvested}</Column>
        <Column align="end">{labels.btcAmount}</Column>
        <Column align="end">{labels.purchasePrice}</Column>
        <Column align="end">{labels.variation}</Column>
        <Column align="end">{labels.currentGrossValue}</Column>
      </TableHeader>
      <TableBody>
        {investments.map((investment) => (
          <Row key={investment.id} id={investment.id}>
            <Cell>
              <span className="font-semibold">{formatDate(investment.purchasedAt)}</span>
            </Cell>
            <Cell align="end">{formatMoney(investment.amountInvested)}</Cell>
            <Cell align="end">{formatBtc(investment.btcAmount)}</Cell>
            <Cell align="end">{formatMoney(investment.purchasePrice)}</Cell>
            <Cell align="end">
              <Variation percent={investment.priceVariationPercent} />
            </Cell>
            <Cell align="end">
              <span className="font-semibold">{formatMoney(investment.currentGrossValue)}</span>
            </Cell>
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
        <li key={investment.id} className="rounded-lg border border-divider p-4">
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

function Tile({ label, children, tone }: { label: string; children: ReactNode; tone?: string }) {
  return (
    <div className={TILE}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={cx('text-xl font-semibold tracking-tight tabular-nums', tone)}>{children}</dd>
    </div>
  );
}

/** Somas exatas em centavos e satoshis; sem percentual (FR-030). */
function PositionTotals({
  investments,
  quotedAt,
  isStale,
}: {
  investments: readonly Investment[];
  quotedAt: Date;
  isStale: boolean;
}) {
  const summary = summarize(investments);
  if (summary === null) return null;
  return (
    <ScreenBlock title={labels.totals}>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Tile label={labels.totalInvested}>{formatMoney(summary.totalInvested)}</Tile>
        <Tile label={labels.currentGrossValue}>{formatMoney(summary.currentGrossValue)}</Tile>
        <Tile label={labels.result} tone={DIRECTION_TONE[summary.direction]}>
          {formatSignedMoney(summary.result)}
        </Tile>
        <Tile label={labels.totalBtc}>{formatBtc(totalBitcoin(investments))}</Tile>
      </dl>
      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        {labels.quotedAt(formatTime(quotedAt))}
        {isStale && <Badge variant="stale">{states.stale}</Badge>}
      </p>
    </ScreenBlock>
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
    <div className="flex flex-col gap-6">
      <PositionTotals investments={investments} quotedAt={quote.quotedAt} isStale={isStale} />
      <ScreenBlock
        title={labels.activeTitle}
        headerAside={<span className="text-sm text-muted">{labels.count(investments.length)}</span>}
      >
        <div aria-hidden={!isWide} className="hidden overflow-x-auto md:block">
          <InvestmentTable investments={investments} />
        </div>
        <div aria-hidden={isWide} className="md:hidden">
          <InvestmentCards investments={investments} />
        </div>
      </ScreenBlock>
      <Alert tone="info">
        <div className="flex gap-3">
          <InfoIcon className="mt-0.5 size-5" />
          <div className="flex flex-col gap-1">
            <p className="font-semibold">{labels.spreadTitle}</p>
            <p>{notices.spreadExplanation}</p>
          </div>
        </div>
      </Alert>
    </div>
  );
}
