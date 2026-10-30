import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  balanceResponse,
  currentQuoteResponse,
  dailyVolumeResponse,
  depositResponse,
  loginResponse,
  positionsResponse,
  problemDetails,
  purchaseResponse,
  quoteHistoryResponse,
  redemptionResponse,
  registerResponse,
  statementResponse,
} from '../../src/infrastructure/schemas';
import { FIXTURE_REGISTRY } from '../msw/fixtures';

// Complementar ao fixtures.contract.test.ts: toda fixture válida pelo OpenAPI da 001 MUST ser
// aceita pelos schemas do cliente (detecta cliente mais estrito que o contrato).

const SUCCESS_SCHEMAS: Record<string, z.ZodType> = {
  'post /v1/accounts': registerResponse,
  'post /v1/auth/login': loginResponse,
  'post /v1/deposits': depositResponse,
  'get /v1/balance': balanceResponse,
  'get /v1/quotes/current': currentQuoteResponse,
  'get /v1/quotes/history': quoteHistoryResponse,
  'post /v1/purchases': purchaseResponse,
  'post /v1/redemptions': redemptionResponse,
  'get /v1/investments': positionsResponse,
  'get /v1/volume/daily': dailyVolumeResponse,
  'get /v1/statement': statementResponse,
};

const cases = FIXTURE_REGISTRY.map(
  (entry) => [entry.method.toUpperCase(), entry.path, entry.status, entry.name, entry] as const,
);

describe('fixtures do MSW × schemas Zod do cliente', () => {
  it.each(cases)('%s %s %i (%s)', (_method, _path, _status, _name, entry) => {
    const schema =
      entry.contentType === 'application/problem+json'
        ? problemDetails
        : SUCCESS_SCHEMAS[`${entry.method} ${entry.path}`];
    expect(schema, 'schema do cliente ausente').toBeDefined();
    const result = schema?.safeParse(entry.body);
    expect(result?.error?.issues ?? []).toEqual([]);
  });
});
