import * as accounts from './accounts';
import * as investments from './investments';
import { problem, validationFailed, type ProblemSuffix } from './problems';
import * as quotes from './quotes';
import * as statement from './statement';
import * as wallet from './wallet';

export * from './accounts';
export * from './investments';
export * from './problems';
export * from './quotes';
export * from './statement';
export * from './wallet';

export type HttpMethod = 'get' | 'post';

export interface FixtureEntry {
  readonly name: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly status: number;
  readonly contentType: 'application/json' | 'application/problem+json';
  readonly body: unknown;
}

/** Os 11 endpoints de negócio da 001 consumidos pelo cliente. */
export const ENDPOINTS = [
  ['post', '/v1/accounts'],
  ['post', '/v1/auth/login'],
  ['post', '/v1/deposits'],
  ['get', '/v1/balance'],
  ['get', '/v1/quotes/current'],
  ['get', '/v1/quotes/history'],
  ['post', '/v1/purchases'],
  ['post', '/v1/redemptions'],
  ['get', '/v1/investments'],
  ['get', '/v1/volume/daily'],
  ['get', '/v1/statement'],
] as const satisfies readonly (readonly [HttpMethod, string])[];

const success = (
  method: HttpMethod,
  path: string,
  status: number,
  bodies: Record<string, unknown>,
): FixtureEntry[] =>
  Object.entries(bodies).map(([name, body]) => ({
    name,
    method,
    path,
    status,
    contentType: 'application/json',
    body,
  }));

const problems = (method: HttpMethod, path: string, suffixes: ProblemSuffix[]): FixtureEntry[] =>
  suffixes.map((suffix) => {
    const body = problem(suffix, path);
    return {
      name: suffix,
      method,
      path,
      status: body.status,
      contentType: 'application/problem+json',
      body,
    };
  });

const validation = (path: string, fields: string[]): FixtureEntry[] =>
  fields.map((field) => ({
    name: `validation-failed:${field}`,
    method: 'post',
    path,
    status: 400,
    contentType: 'application/problem+json',
    body: validationFailed(path, field),
  }));

const COMMON: ProblemSuffix[] = ['rate-limited', 'internal-error'];
const PROTECTED: ProblemSuffix[] = ['unauthenticated', ...COMMON];

/**
 * Toda resposta que os handlers do MSW podem devolver, validada contra a cópia do OpenAPI da
 * 001 por tests/contract/fixtures.contract.test.ts.
 */
export const FIXTURE_REGISTRY: readonly FixtureEntry[] = [
  ...success('post', '/v1/accounts', 201, { registerSuccess: accounts.registerSuccess }),
  ...validation('/v1/accounts', ['name', 'email', 'password']),
  ...problems('post', '/v1/accounts', ['email-already-registered', ...COMMON]),

  ...success('post', '/v1/auth/login', 200, { loginSuccess: accounts.loginSuccess }),
  ...validation('/v1/auth/login', ['email', 'password']),
  ...problems('post', '/v1/auth/login', ['invalid-credentials', ...COMMON]),

  ...success('post', '/v1/deposits', 201, { depositSuccess: wallet.depositSuccess }),
  ...problems('post', '/v1/deposits', ['invalid-amount', ...PROTECTED]),

  ...success('get', '/v1/balance', 200, {
    balanceZero: wallet.balanceZero,
    balance50: wallet.balance50,
    balance100: wallet.balance100,
    balance180: wallet.balance180,
    balance1000: wallet.balance1000,
  }),
  ...problems('get', '/v1/balance', PROTECTED),

  ...success('get', '/v1/quotes/current', 200, {
    quoteCurrent: quotes.quoteCurrent,
    quote520k: quotes.quote520k,
    quoteAt14h: quotes.quoteAt14h,
  }),
  ...problems('get', '/v1/quotes/current', ['quote-unavailable', ...PROTECTED]),

  ...success('get', '/v1/quotes/history', 200, {
    historyFull: quotes.historyFull,
    historyWithGap: quotes.historyWithGap,
    historySinglePoint: quotes.historySinglePoint,
    historyEmpty: quotes.historyEmpty,
  }),
  ...problems('get', '/v1/quotes/history', PROTECTED),

  ...success('post', '/v1/purchases', 201, {
    purchaseSuccess: investments.purchaseSuccess,
    purchaseSuccessAt520k: investments.purchaseSuccessAt520k,
  }),
  ...problems('post', '/v1/purchases', [
    'invalid-amount',
    'insufficient-balance',
    'quote-unavailable',
    ...PROTECTED,
  ]),

  ...success('post', '/v1/redemptions', 201, {
    redemptionWithReinvestment: investments.redemptionWithReinvestment,
    redemptionWithoutReinvestment: investments.redemptionWithoutReinvestment,
  }),
  ...problems('post', '/v1/redemptions', [
    'invalid-amount',
    'redemption-exceeds-available',
    'quote-unavailable',
    ...PROTECTED,
  ]),

  ...success('get', '/v1/investments', 200, {
    positionDefault: investments.positionDefault,
    positionAB: investments.positionAB,
    positionAllDirections: investments.positionAllDirections,
    positionEmpty: investments.positionEmpty,
    positionGain: investments.positionGain,
    positionLoss: investments.positionLoss,
    positionForRedemption: investments.positionForRedemption,
  }),
  ...problems('get', '/v1/investments', ['quote-unavailable', ...PROTECTED]),

  ...success('get', '/v1/volume/daily', 200, {
    dailyVolume: investments.dailyVolume,
    dailyVolumeZero: investments.dailyVolumeZero,
  }),
  ...problems('get', '/v1/volume/daily', PROTECTED),

  ...success('get', '/v1/statement', 200, {
    statementDefault: statement.statementDefault,
    statementEmpty: statement.statementEmpty,
    statementFromSeptember: statement.statementFromSeptember,
  }),
  ...problems('get', '/v1/statement', ['invalid-date-range', ...PROTECTED]),
];
