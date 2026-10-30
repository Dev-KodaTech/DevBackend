import type { StatementFilter } from '../../application/ports';

export const queryKeys = {
  balance: ['balance'],
  quoteCurrent: ['quote', 'current'],
  quoteHistory: ['quote', 'history'],
  positions: ['positions'],
  volumeDaily: ['volume', 'daily'],
  statementAll: ['statement'],
  statement: (filter: StatementFilter) => ['statement', { from: filter.from, to: filter.to }],
} as const;
