import { delay as wait, http, HttpResponse, type HttpHandler } from 'msw';
import {
  dailyVolumeZero,
  historyEmpty,
  historySinglePoint,
  historyWithGap as historyWithGapBody,
  positionEmpty,
  problem,
  purchaseSuccessAt520k,
  quote520k,
  redemptionWithoutReinvestment,
  statementEmpty,
  validationFailed as validationFailedBody,
  type ProblemSuffix,
} from './fixtures';
import { json, pathOf, problemResponse, route, type RouteKey } from './route';

export {
  countRequests,
  requestLog,
  resetRequestLog,
  type LoggedRequest,
  type RouteKey,
} from './route';

// Cenários nomeados: cada um devolve handlers que sobrepõem os padrões via `worker.use(...)`.

const failWith = (key: RouteKey, suffix: ProblemSuffix, retryAfter?: number): HttpHandler[] => [
  route(key, () => problemResponse(problem(suffix, pathOf(key)), retryAfter)),
];

const respondWith = (key: RouteKey, body: unknown): HttpHandler[] => [route(key, () => json(body))];

const networkError = (key: RouteKey): HttpHandler[] => [route(key, () => HttpResponse.error())];

export const scenarios = {
  /** Cotação indisponível (503 + Retry-After 10) em todo bloco que depende dela. */
  quoteUnavailable: (): HttpHandler[] => [
    ...failWith('GET /v1/quotes/current', 'quote-unavailable'),
    ...failWith('GET /v1/investments', 'quote-unavailable'),
  ],
  positionsNetworkError: () => networkError('GET /v1/investments'),
  balanceNetworkError: () => networkError('GET /v1/balance'),
  rateLimited: (retryAfterSeconds: number, key: RouteKey = 'POST /v1/auth/login') =>
    failWith(key, 'rate-limited', retryAfterSeconds),
  insufficientBalance: () => failWith('POST /v1/purchases', 'insufficient-balance'),
  redemptionExceeds: () => failWith('POST /v1/redemptions', 'redemption-exceeds-available'),
  invalidAmount: (key: RouteKey = 'POST /v1/deposits') => failWith(key, 'invalid-amount'),
  invalidDateRange: () => failWith('GET /v1/statement', 'invalid-date-range'),
  emailAlreadyRegistered: () => failWith('POST /v1/accounts', 'email-already-registered'),
  validationFailed: (field: string, key: RouteKey = 'POST /v1/accounts'): HttpHandler[] => [
    route(key, () => problemResponse(validationFailedBody(pathOf(key), field))),
  ],
  invalidCredentials: () => failWith('POST /v1/auth/login', 'invalid-credentials'),
  unauthenticated: (key: RouteKey = 'GET /v1/balance') => failWith(key, 'unauthenticated'),
  internalError: (key: RouteKey = 'GET /v1/quotes/current') => failWith(key, 'internal-error'),
  /** Atrasa toda chamada a /v1 antes de seguir para o handler correspondente. */
  delay: (ms: number): HttpHandler[] => [
    http.all('*/v1/*', async () => {
      await wait(ms);
    }),
  ],
  neverResponds: (key: RouteKey): HttpHandler[] => [
    route(key, async () => {
      await wait('infinite');
      return json({});
    }),
  ],
  emptyPositions: () => respondWith('GET /v1/investments', positionEmpty),
  emptyStatement: () => respondWith('GET /v1/statement', statementEmpty),
  emptyHistory: () => respondWith('GET /v1/quotes/history', historyEmpty),
  historyWithGap: () => respondWith('GET /v1/quotes/history', historyWithGapBody),
  singlePoint: () => respondWith('GET /v1/quotes/history', historySinglePoint),
  zeroVolume: () => respondWith('GET /v1/volume/daily', dailyVolumeZero),
  quoteChangesTo520k: () => respondWith('GET /v1/quotes/current', quote520k),
  /** Compra de R$ 500,00 executada a R$ 520.000,00 (cotação mudou após a prévia). */
  purchaseAt520k: (): HttpHandler[] => [
    route('POST /v1/purchases', () => json(purchaseSuccessAt520k, 201)),
  ],
  /** Resgate que liquida investimentos inteiros, sem reinvestimento (`reinvestment: null`). */
  redemptionWithoutReinvestment: (): HttpHandler[] => [
    route('POST /v1/redemptions', () => json(redemptionWithoutReinvestment, 201)),
  ],
  /** Resposta de sucesso arbitrária (fixture registrada) para uma rota. */
  respondWith,
};
