/**
 * Teste de carga (SC-006) contra o ambiente do `docker compose`.
 *
 * Cria uma conta, autentica e dispara, em paralelo, 50 req/s por 60 s em cada rota:
 * `GET /v1/balance`, `GET /v1/quotes/current` e `POST /v1/deposits`. Imprime p50/p95 por rota e
 * termina com código ≠ 0 se algum p95 passar de 300 ms (meta interna do plan) ou de 2 s (SC-006),
 * ou se houver respostas fora de 2xx.
 *
 * Requer `RATE_LIMIT_GLOBAL_PER_MINUTE` elevado na API (ex.: `100000`), porque toda a carga sai
 * do mesmo IP.
 *
 * Uso: `pnpm load-test` (variáveis opcionais: `BASE_URL`, `RATE`, `DURATION_SECONDS`).
 */
import { randomUUID } from 'node:crypto';

import autocannon, { type Options, type Result } from 'autocannon';

const BASE_URL = process.env.BASE_URL ?? 'http://localhost:3000';
const RATE = Number(process.env.RATE ?? 50);
const DURATION_SECONDS = Number(process.env.DURATION_SECONDS ?? 60);
const INTERNAL_P95_TARGET_MS = 300;
const SC006_P95_LIMIT_MS = 2000;

type Scenario = { label: string; method: 'GET' | 'POST'; path: string; body?: string };

type Measurement = {
  label: string;
  p50: number;
  p95: number;
  total: number;
  non2xx: number;
  errors: number;
  statusCodes: Record<string, number>;
};

const SCENARIOS: Scenario[] = [
  { label: 'GET /v1/balance', method: 'GET', path: '/v1/balance' },
  { label: 'GET /v1/quotes/current', method: 'GET', path: '/v1/quotes/current' },
  {
    label: 'POST /v1/deposits',
    method: 'POST',
    path: '/v1/deposits',
    body: JSON.stringify({ amount: '1.00' }),
  },
];

async function postJson(path: string, body: unknown): Promise<unknown> {
  const response = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(`${path} respondeu ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

async function createAccessToken(): Promise<string> {
  const email = `load-${randomUUID()}@example.com`;
  const password = 'carga-s3nh4-forte';
  await postJson('/v1/accounts', { name: 'Teste de carga', email, password });
  const { accessToken } = (await postJson('/v1/auth/login', { email, password })) as {
    accessToken: string;
  };
  return accessToken;
}

function percentile(sorted: readonly number[], fraction: number): number {
  if (sorted.length === 0) return Number.NaN;
  const index = Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1);
  return sorted[Math.max(0, index)] ?? Number.NaN;
}

function run(scenario: Scenario, accessToken: string): Promise<Measurement> {
  const latencies: number[] = [];
  const options: Options = {
    url: `${BASE_URL}${scenario.path}`,
    method: scenario.method,
    headers: {
      authorization: `Bearer ${accessToken}`,
      ...(scenario.body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(scenario.body === undefined ? {} : { body: scenario.body }),
    connections: 10,
    overallRate: RATE,
    duration: DURATION_SECONDS,
  };

  return new Promise((resolve, reject) => {
    const instance = autocannon(options, (error: Error | null, result: Result) => {
      if (error !== null) {
        reject(error);
        return;
      }
      const sorted = latencies.toSorted((a, b) => a - b);
      resolve({
        label: scenario.label,
        p50: percentile(sorted, 0.5),
        p95: percentile(sorted, 0.95),
        total: result.requests.total,
        non2xx: result.non2xx,
        errors: result.errors,
        statusCodes: Object.fromEntries(
          Object.entries(result.statusCodeStats).map(([status, { count }]) => [status, count]),
        ),
      });
    });
    instance.on('response', (_client, _statusCode, _resBytes, responseTime) => {
      latencies.push(responseTime);
    });
  });
}

const formatMs = (value: number) => `${value.toFixed(1)} ms`;

async function main(): Promise<number> {
  console.log(
    `Teste de carga em ${BASE_URL}: ${RATE} req/s por rota durante ${DURATION_SECONDS} s`,
  );
  const accessToken = await createAccessToken();
  const measurements = await Promise.all(SCENARIOS.map((scenario) => run(scenario, accessToken)));

  console.table(
    measurements.map(({ label, p50, p95, total, non2xx, errors, statusCodes }) => ({
      rota: label,
      p50: formatMs(p50),
      p95: formatMs(p95),
      requisicoes: total,
      'req/s': (total / DURATION_SECONDS).toFixed(1),
      non2xx,
      erros: errors,
      status: JSON.stringify(statusCodes),
    })),
  );

  const failures = measurements.flatMap(({ label, p95, non2xx, errors }) => [
    ...(p95 > SC006_P95_LIMIT_MS ? [`${label}: p95 ${formatMs(p95)} > 2 s (SC-006)`] : []),
    ...(p95 > INTERNAL_P95_TARGET_MS
      ? [`${label}: p95 ${formatMs(p95)} > ${INTERNAL_P95_TARGET_MS} ms (meta interna)`]
      : []),
    ...(non2xx > 0 ? [`${label}: ${non2xx} respostas fora de 2xx`] : []),
    ...(errors > 0 ? [`${label}: ${errors} erros de conexão`] : []),
  ]);

  if (failures.length > 0) {
    console.error(`\nFALHOU:\n- ${failures.join('\n- ')}`);
    return 1;
  }
  console.log('\nOK: todos os p95 dentro da meta interna (300 ms) e de SC-006 (2 s).');
  return 0;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error);
    process.exit(1);
  },
);
