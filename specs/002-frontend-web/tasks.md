---

description: "Task list for Frontend Web do Cliente (feature 002)"
---

# Tasks: Frontend Web do Cliente — Plataforma de Investimento em Bitcoins

**Input**: Design documents from `/specs/002-frontend-web/`

**Prerequisites**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/api-client.md](./contracts/api-client.md),
[contracts/routes.md](./contracts/routes.md), [quickstart.md](./quickstart.md)

**Tests**: OBRIGATÓRIOS. A Constitution (Princípio IV, inclusive "Aplicação ao cliente web")
exige testes escritos antes ou durante a implementação. Em cada fase, as tarefas de teste vêm
antes das de implementação e MUST falhar antes do código ser escrito (Red → Green → Refactor).
A API simulada (MSW) é validada contra a cópia do OpenAPI da 001, nunca contra o cliente.

**Organization**: tarefas agrupadas por user story. As cinco histórias P1 são ordenadas por
dependência de entrega (US1 sessão → US4 saldo no cabeçalho → US2 Dashboard → US3 Depósito →
US5 Compra); US6–US8 (P2) e US9 (P3) seguem a prioridade da spec. Cada fase termina em um
incremento testável de forma independente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: user story a que a tarefa pertence (US1…US9)
- Todo caminho é relativo à raiz do repositório; o cliente web vive em `web/`

## Path Conventions

- Cliente web (este projeto): `web/src/{domain,application,infrastructure,interface,main}` e
  `web/tests/{unit,component,contract,build,e2e,smoke,msw,public}`
- Backend da 001: raiz do repositório — **não é alterado por nenhuma tarefa desta lista**
- Compose da raiz: `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.e2e.yml` (novo)
- Imports permitidos: `interface → application → domain`; `infrastructure → application/domain`;
  `main → todos`; ninguém importa `main` (verificado por lint, research.md §17)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: criar o pacote `web/`, toolchain, lint por camadas, configs de teste e a cópia do
OpenAPI da 001 que valida as fixtures.

- [X] T001 Criar o esqueleto do pacote em `web/package.json` (`name: bitcoins-web`, `private`, `type: module`, `packageManager: pnpm@10`, `engines.node: >=24`, scripts `dev`, `build` (`tsc -b && vite build`), `preview`, `lint`, `format`, `format:check`, `typecheck` (`tsc -b --noEmit`), `contract:sync` (`tsx scripts/sync-openapi.ts`), `test:unit` (`vitest run --project unit`), `test:component` (`vitest run --project component`), `test:budget` (`vite build && vitest run --project build`), `test:e2e` (`playwright test --project e2e`), `test:smoke` (`playwright test --project smoke`), `test` (unit + component + budget)), `web/index.html` (`<html lang="pt-BR">`, `<div id="root">`, `<script type="module" src="/src/main/main.tsx">`, sem script nem estilo inline), `web/.gitignore` (`node_modules`, `dist`, `playwright-report`, `test-results`), `web/.npmrc`
- [X] T002 Declarar dependências em `web/package.json` e gerar `web/pnpm-lock.yaml` com `pnpm install`: runtime `react@19.3`, `react-dom@19.3`, `@tanstack/react-router@1`, `@tanstack/react-query@5`, `zustand@5`, `react-hook-form@7`, `zod@4`, `@hookform/resolvers`, `react-aria-components@1`, `recharts@3`; dev `typescript@6.0`, `vite@8`, `@vitejs/plugin-react@6`, `tailwindcss@4.3`, `@tailwindcss/vite`, `vitest@5`, `@vitest/browser-playwright`, `vitest-browser-react`, `@testing-library/react`, `@testing-library/user-event`, `msw@3`, `@msw/playwright@0.7.0` (versão exata), `@playwright/test@1.64`, `@axe-core/playwright`, `@apidevtools/swagger-parser`, `ajv@8`, `ajv-formats`, `fast-check`, `eslint@9`, `typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y@6.10`, `eslint-plugin-check-file`, `eslint-config-prettier`, `prettier@3`, `prettier-plugin-tailwindcss`, `@types/react`, `@types/react-dom`, `@types/node`, `tsx` (sem TS 7, sem ESLint 10)
- [X] T003 [P] Criar `web/tsconfig.json` (project references), `web/tsconfig.app.json` (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `moduleResolution: bundler`, `target: ES2024`, `lib: [ES2024, DOM, DOM.Iterable]`, `jsx: react-jsx`, `include: src`) e `web/tsconfig.node.json` (configs do Vite/Vitest/Playwright, `scripts/`, `tests/`)
- [X] T004 [P] Criar `web/vite.config.ts` com `@vitejs/plugin-react`, `@tailwindcss/vite`, `server.proxy['/v1'] = { target: 'http://localhost:3000', changeOrigin: false }`, `build.manifest: true`, `build.sourcemap: false`, `build.rollupOptions.output.manualChunks` isolando `recharts` em chunk próprio
- [X] T005 [P] Criar `web/eslint.config.js` (ESLint 9 flat: `typescript-eslint` type-checked, `eslint-plugin-react-hooks`, `eslint-plugin-jsx-a11y` strict, `eslint-plugin-check-file` kebab-case para arquivos e pastas, `@typescript-eslint/naming-convention` PascalCase para componentes e tipos, `no-restricted-imports` por camada exatamente como a tabela de research.md §17 — `domain/**` sem pacotes npm nem outras camadas; `application/**` sem `react*`, `@tanstack/*`, `zustand`, `zod`, `react-aria-components`, `recharts`, `infrastructure/`, `interface/`, `main/`; `infrastructure/**` sem `react*`, `@tanstack/*`, `zustand`, `react-aria-components`, `recharts`, `interface/`, `main/`; `interface/**` sem `infrastructure/`, `main/` e com `no-restricted-globals` para `fetch`; `interface/session/**` sem `interface/queries/**`; `src/**` exceto `main/` sem `main/**`; `@typescript-eslint/only-throw-error` ativa em todo o projeto com override desligando-a **somente** em `src/interface/queries/result-bridge.ts`; `eslint-config-prettier` por último) e `web/.prettierrc` (`prettier-plugin-tailwindcss`, `singleQuote`, `printWidth: 100`) + `web/.prettierignore`
- [X] T006 [P] Criar `web/src/interface/theme/tokens.css` com `@import "tailwindcss";` e `@theme` definindo cores (texto ≥ 4,5:1 e componentes ≥ 3:1 sobre o fundo), tokens semânticos `--color-up`, `--color-down`, `--color-flat`, `--color-current`, `--color-stale`, `--color-danger`, anel de foco (≥ 3:1), tipografia, espaçamento e raio; breakpoint `md` = 768 px; nenhum estilo inline em lugar algum
- [X] T007 [P] Criar `web/vitest.config.ts` com `test.projects`: `unit` (`environment: node`, `include: ['tests/unit/**/*.test.ts', 'tests/contract/**/*.test.ts']`), `component` (`browser.enabled`, provider `@vitest/browser-playwright`, `instances: [{ browser: 'chromium' }]`, `headless`, `include: ['tests/component/**/*.test.tsx']`, `publicDir: 'tests/public'`, `setupFiles: ['tests/component/setup.ts']`), `build` (`include: ['tests/build/**/*.test.ts']`, `environment: node`)
- [X] T008 [P] Criar `web/playwright.config.ts` com projetos `e2e` (`testDir: tests/e2e`, `baseURL: http://localhost:8080`, chromium, `webServer: { command: 'pnpm build && docker compose -f ../docker-compose.yml -f ../docker-compose.e2e.yml up --wait web', url: 'http://localhost:8080/', reuseExistingServer: !CI }`) e `smoke` (`testDir: tests/smoke`, `baseURL: http://localhost:8080`, sem `webServer`, `retries: 0`, `workers: 1`); `reporter: html` em `playwright-report/`, `trace: on-first-retry`, `outputDir: test-results/`
- [X] T009 [P] Criar `web/scripts/sync-openapi.ts`: `GET ${API_URL ?? 'http://localhost:3000'}/docs/json`, normaliza (chaves ordenadas recursivamente, 2 espaços, newline final) e grava `web/tests/contract/openapi-001.json`; com `--check` apenas compara com o arquivo existente e sai com código 1 e mensagem "cópia do OpenAPI desatualizada: rode pnpm contract:sync" quando divergir
- [X] T010 [P] Gerar o worker do MSW com `pnpm exec msw init tests/public --save` → `web/tests/public/mockServiceWorker.js` (servido só pelo projeto `component`); criar `web/public/favicon.svg` e garantir que `web/public/` não contém service worker
- [X] T011 [P] Criar a árvore de diretórios com `.gitkeep`: `web/src/{domain/models,application/ports,application/use-cases,infrastructure/http,infrastructure/schemas,infrastructure/gateways,infrastructure/session,interface/router/routes,interface/screens,interface/components/ui,interface/components/layout,interface/components/blocks,interface/components/feedback,interface/queries,interface/session,interface/forms,interface/errors,interface/i18n,main}` e `web/tests/{unit/domain,unit/infrastructure,unit/interface,component,contract,build,e2e/stories,e2e/support,smoke,msw/handlers,msw/fixtures}`
- [X] T012 Sincronizar a cópia do OpenAPI: subir a API da 001 conforme quickstart.md §1, rodar `pnpm --dir web contract:sync` e versionar `web/tests/contract/openapi-001.json`; confirmar que `pnpm --dir web contract:sync --check` sai com 0

**Checkpoint**: `pnpm --dir web typecheck`, `lint` e `format:check` rodam (vazios) sem erro.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio base, portas, cliente HTTP, gateways, MSW fiel ao OpenAPI, ponte
Result ↔ Query, sessão, primitivos de UI, roteador, shell, composição, nginx/compose e
suporte de E2E. Nenhuma user story começa antes do fim desta fase.

**⚠️ CRITICAL**: no user story work can begin until this phase is complete.

### Domínio (puro, sem imports de pacotes)

- [X] T013 [P] Testes unitários de `Result` e aritmética inteira em `web/tests/unit/domain/result.test.ts` (`ok`/`err`, narrowing por `isOk`) e `web/tests/unit/domain/integer-math.test.ts` (`divideFloor(-1239n, 1000n) = -2n`, `divideFloor(1239n, 1000n) = 1n`, `divideCeil(28571428n, 100000000n)`-style casos, `divideTrunc` só para operandos ≥ 0)
- [X] T014 [P] Implementar `web/src/domain/result.ts` (`Result<T, E> = { isOk: true; value: T } | { isOk: false; error: E }`, `ok()`, `err()`) e `web/src/domain/integer-math.ts` (`divideFloor` subtrai 1 quando `a < 0` e resto ≠ 0; `divideCeil = (a + b - 1n) / b` para positivos; `divideTrunc` nativa)
- [X] T015 [P] Testes unitários de `Money` e `BitcoinAmount` em `web/tests/unit/domain/money.test.ts` e `web/tests/unit/domain/bitcoin-amount.test.ts`: `moneyFromDecimalString("1234.56") = { cents: 123456n }`, recusa `"1234.5"`, `"1,234.56"`, `"-1.00"`; `toDecimalString` round-trip; `add`/`subtract`/`compare`/`isZero`; `btcFromDecimalString("0.00100000") = { satoshis: 100000n }`, recusa 7 ou 9 casas; nunca `number`
- [X] T016 [P] Implementar `web/src/domain/money.ts` (`Money { cents: bigint }`, `moneyFromDecimalString` com `^\d+\.\d{2}$`, `toDecimalString`, `addMoney`, `subtractMoney`, `compareMoney`, `isZeroMoney`, `ZERO_MONEY`) e `web/src/domain/bitcoin-amount.ts` (`BitcoinAmount { satoshis: bigint }`, `btcFromDecimalString` com `^\d+\.\d{8}$`, `addBtc`, `ZERO_BTC`)
- [X] T017 [P] Testes unitários de formatação em `web/tests/unit/domain/format.test.ts`: `formatMoney(123456n) = "R$ 1.234,56"`, `formatMoney(100000000n) = "R$ 1.000.000,00"` exato, `formatSignedMoney(+5000n) = "+R$ 50,00"`, `formatSignedMoney(-1239n) = "−R$ 12,39"`, `formatBtc(100000n) = "0,00100000 BTC"`, `formatBtc(0n) = "0,00000000 BTC"`, `formatBasisPoints(123n) = "+1,23%"`, `formatBasisPoints(-124n) = "−1,24%"`, `formatBasisPoints(0n) = "0,00%"`, `formatPercentString("-1.00") = "−1,00%"`, `formatPercentString("10.00") = "+10,00%"`, `formatPercentString("0.00") = "0,00%"`, `formatDateTime(new Date("2026-10-30T16:10:00Z")) = "30/10/2026 13:10"` e `formatTime = "13:10"` com `process.env.TZ` forçado a `UTC` e a `Asia/Tokyo` (sempre America/Sao_Paulo), `formatDate`, `formatCivilDate("2026-10-01") = "01/10/2026"`
- [X] T018 [P] Implementar `web/src/domain/format.ts`: `formatMoney` a partir do `bigint` (parte inteira agrupada com `.` e fração de 2 dígitos, sem converter o valor inteiro para `number`), `formatSignedMoney`, `formatBtc`, `formatBasisPoints` (sinal explícito, zero sem sinal, sinal de menos tipográfico `−`), `formatPercentString` (string da API sem reconversão numérica), `formatDateTime`/`formatDate`/`formatTime` via `Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' })`, `formatCivilDate`
- [X] T019 [P] Testes unitários de expiração em `web/tests/unit/domain/session-expiry.test.ts`: `computeExpiresAt(loginAt, 3600) = loginAt + 3_600_000 − 5_000`; `remainingMs` nunca negativo; `isExpired(expiresAt, now)` verdadeiro quando `now >= expiresAt`
- [X] T020 [P] Implementar `web/src/domain/session-expiry.ts` (`computeExpiresAt`, `remainingMs`, `isExpired`; margem `EXPIRY_MARGIN_MS = 5_000`)
- [X] T021 [P] Testes unitários e de propriedade do parser pt-BR em `web/tests/unit/domain/amount-input.test.ts`: tabela de data-model.md §10 (`"1.234,56"`, `"1234,56"`, `"1234"`, `"0,5"`, `"1.000.000,00"`, `"0,01"` → ok com centavos exatos; `""`, `"   "` → `Empty`; `"10,005"`, `"1,234"` → `TooManyDecimals` sem arredondar; `"0"`, `"0,00"` → `Zero`; `"-5"`, `"abc"`, `"1234.56"`, `"1.23"`, `"1,2,3"`, `"12,"`, `"R$ 10"` → `InvalidFormat`; 15 dígitos inteiros aceitos, 16 → `TooLarge`); `fast-check`: para todo `Money` com até 15 dígitos, `parseAmountPtBr(formatAmountInput(m)) = ok(m)`
- [X] T022 [P] Implementar `web/src/domain/amount-input.ts`: `parseAmountPtBr(text): Result<Money, AmountInputError>` com gramática `^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$` após `trim`, ≤ 15 dígitos inteiros, `AmountInputError = 'Empty' | 'TooManyDecimals' | 'Zero' | 'InvalidFormat' | 'TooLarge'`; `formatAmountInput(Money) = "1.234,56"`
- [X] T023 [P] Criar os modelos em `web/src/domain/models/`: `quote.ts` (`Quote { buyPrice, sellPrice, quotedAt: Date }`), `history-point.ts` (`HistoryPoint { slotAt, buyPrice, sellPrice }`), `investment.ts` (`Investment { id, purchasedAt, amountInvested, btcAmount, purchasePrice, priceVariationPercent: string, currentGrossValue }`, `Position { investments, quote: { buyPrice, quotedAt } }`), `statement-entry.ts` (`StatementEntryType = 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT'`, `StatementEntry { id, type, amount, btcAmount: BitcoinAmount | null, price: Money | null, occurredAt }`, `Statement { from, to, entries }`), `daily-volume.ts`, `operation-results.ts` (`DepositResult`, `PurchaseResult`, `Reinvestment`, `RedemptionResult` com `reinvestment: Reinvestment | null` e `closedInvestmentIds: string[]`), `account.ts` (`RegisteredAccount`, `LoginSession { token, expiresInSeconds }`), `civil-date.ts` (`CivilDate` brand `YYYY-MM-DD` + `isValidCivilDate` que recusa `2026-02-31`), `index.ts`

### Aplicação (portas e erro como valor)

- [X] T024 [P] Criar `web/src/application/api-error.ts`: união discriminada com exatamente os 16 kinds de data-model.md §11 (`ValidationFailed { fields: { field: string; message: string }[] }`, `InvalidAmount`, `InvalidDateRange`, `InvalidCredentials`, `Unauthenticated`, `NotFound`, `EmailAlreadyRegistered`, `InsufficientBalance`, `RedemptionExceedsAvailable`, `RateLimited { retryAfterSeconds }`, `QuoteUnavailable { retryAfterSeconds }`, `InternalError`, `NetworkError`, `Timeout`, `OutcomeUnknown`, `ContractViolation { reason }`), `API_ERROR_KINDS` (array `as const` com os 16), `isRetryable(e)` verdadeiro só para `QuoteUnavailable`, `InternalError`, `NetworkError`, `Timeout`
- [X] T025 [P] Criar as portas em `web/src/application/ports/`: `auth-gateway.ts` (`register`, `login`), `wallet-gateway.ts` (`getBalance`, `deposit`), `quote-gateway.ts` (`getCurrent`, `getHistory`), `investment-gateway.ts` (`purchase`, `redeem`, `listPositions`, `getDailyVolume`), `statement-gateway.ts` (`list({ from?, to? })`), todas `Promise<Result<T, ApiError>>` com as assinaturas de contracts/api-client.md; `session-storage.ts` (`StoredSession { token, expiresAt }`, `load(): StoredSession | null`, `save(s): Result<void, { kind: 'StorageUnavailable' }>`, `clear(): void`); `session-broadcast.ts` (`publish({ type: 'logout' })`, `subscribe(handler): () => void`); `index.ts`

### Infraestrutura (schemas, HTTP, gateways, sessão)

- [X] T026 [P] Testes unitários dos schemas em `web/tests/unit/infrastructure/schemas.test.ts`: `moneyString` aceita `"1234.56"` → `Money`, recusa `"1234.5"`; `btcString` exige 8 casas; `percentString` `^-?\d+\.\d{2}$`; `instant` → `Date`; `civilDate`; cada schema de resposta aceita o exemplo de sucesso de `specs/001-bitcoin-investment-api/contracts/http-api.md` e recusa campo ausente; `quoteHistoryResponse` recusa `slotAt` fora de múltiplo de 10 min; `redemptionResponse` aceita `reinvestment: null`; `problemDetails` `.loose()`
- [X] T027 [P] Implementar `web/src/infrastructure/schemas/primitives.ts`, `problem.ts`, `accounts.ts` (`registerResponse`, `loginResponse` com `tokenType: z.literal('Bearer')`), `wallet.ts` (`balanceResponse`, `depositResponse`), `quotes.ts` (`currentQuoteResponse`, `quoteHistoryResponse` com `refine` de 10 min), `investments.ts` (`purchaseResponse`, `redemptionResponse`, `positionsResponse`, `dailyVolumeResponse`), `statement.ts` (`statementResponse` com `type: z.enum([...])`, `btcAmount`/`price` `nullable`), `index.ts`
- [X] T028 [P] Testes unitários do mapeador em `web/tests/unit/infrastructure/api-error-mapper.test.ts`: cada sufixo de `type` da tabela de contracts/api-client.md mapeia para o `kind` correto; `validation-failed` carrega `errors[]` em `fields`; `Retry-After` lido para `RateLimited` (default 60) e `QuoteUnavailable` (default 10); `about:blank` e sufixo desconhecido → `ContractViolation`; nenhum `ApiError` contém `detail`, `requestId` ou token
- [X] T029 [P] Implementar `web/src/infrastructure/http/problem-details.ts` (`parseProblem(body, headers): Result<ProblemDetails, ContractViolation>`) e `web/src/infrastructure/http/api-error-mapper.ts` (`mapProblemToApiError(problem, headers): ApiError` por sufixo do `type`, não por status)
- [X] T030 Testes unitários do cliente HTTP em `web/tests/unit/infrastructure/http-client.test.ts` com `fetch` stub: envia `Accept: application/json, application/problem+json`, `Content-Type: application/json` só em POST, `Authorization: Bearer` só quando `getToken()` devolve valor e `auth: true`, `x-request-id` UUID; usa `AbortSignal.timeout(15_000)`; status esperado + schema ok → `ok(value)`; schema falha → `ContractViolation`; `problem+json` → mapeado; status inesperado sem problem → `ContractViolation`; `TypeError` → `NetworkError`; `AbortError`/`TimeoutError` → `Timeout`; nunca lança; nenhum erro contém o token
- [X] T031 Implementar `web/src/infrastructure/http/http-client.ts`: `createHttpClient({ baseUrl = '/v1', getToken, fetchImpl = globalThis.fetch, timeoutMs = 15_000 })` com `request<T>({ method, path, query?, body?, schema, expectedStatus, auth })` → `Promise<Result<T, ApiError>>`; `query` omite chaves `undefined`
- [X] T032 [P] Testes unitários dos gateways em `web/tests/unit/infrastructure/gateways.test.ts` (fetch stub): os 11 endpoints com método/caminho/corpo corretos (`amount` via `toDecimalString()`; `from`/`to` omitidos quando ausentes); sucesso decodificado para tipos de domínio; `deposit`/`purchase`/`redeem` convertem `NetworkError` e `Timeout` em `OutcomeUnknown`; `register`/`login` sem `Authorization`; `login` devolve `{ token, expiresInSeconds }`
- [X] T033 [P] Implementar `web/src/infrastructure/gateways/http-auth-gateway.ts`, `http-wallet-gateway.ts`, `http-quote-gateway.ts`, `http-investment-gateway.ts`, `http-statement-gateway.ts` (cada um `create…Gateway(http): Porta`), `index.ts`
- [X] T034 [P] Testes unitários da sessão em `web/tests/unit/infrastructure/session.test.ts`: `BrowserSessionStorage.load()` com JSON inválido ou schema errado → `null` e remove a chave; `save()` com `QuotaExceededError` → `err({ kind: 'StorageUnavailable' })` sem lançar; `clear()` idempotente; `BroadcastChannelSessionBroadcast` ignora mensagens fora do schema `{ type: 'logout' }` e `unsubscribe` fecha o canal
- [X] T035 [P] Implementar `web/src/infrastructure/session/browser-session-storage.ts` (chave `session`, schema Zod `{ token: string, expiresAt: number }`) e `web/src/infrastructure/session/broadcast-channel-session-broadcast.ts` (`BroadcastChannel('session')`)

### API simulada (MSW) e fidelidade ao OpenAPI da 001

- [X] T036 Criar as fixtures em `web/tests/msw/fixtures/`: `accounts.ts` (registro e login com `expiresIn: 3600`, `tokenType: "Bearer"`), `wallet.ts` (saldos `"0.00"`, `"50.00"`, `"180.00"`, `"1000.00"`, depósito `1234.56` → saldo `"1284.56"`), `quotes.ts` (cotação atual `sell 500000.00`/`buy 350000.00` às 13:10 BRT, cotação alternativa `520000.00` às 13:11; histórico com 144 pontos; histórico com 140 pontos e lacuna de 40 min; 1 ponto; vazio), `investments.ts` (posição com A em 20/10/2026 e B em 25/10/2026 com `amountInvested` `500.00`/`240.00`, `currentGrossValue` `550.00`/`300.00`, variações `"10.00"`, `"-1.00"`, `"0.00"`; posição vazia; posição para resumo 1000,00 → 1012,34 e 1000,00 → 987,61; resultados de compra; resgate com `reinvestment` e com `reinvestment: null`; volume `0.00300000`/`0.00050000` em `2026-10-30` e volume zero), `statement.ts` (7 movimentações com os 4 tipos, `btcAmount`/`price` `null` em depósito; lista vazia; `from`/`to` devolvidos), `problems.ts` (um corpo `problem+json` por sufixo de `type` da 001 com `type`, `title`, `status`, `detail`, `instance`, `requestId` e `errors[]` para `validation-failed`); exportar `FIXTURE_REGISTRY: { method, path, status, contentType, body }[]` cobrindo todas
- [X] T037 Criar os handlers em `web/tests/msw/handlers/` (`auth.ts`, `wallet.ts`, `quotes.ts`, `investments.ts`, `statement.ts`, `index.ts` exportando `handlers`) e `web/tests/msw/scenarios.ts`: rotas protegidas exigem `Authorization: Bearer <token>` (senão 401 `unauthenticated`); erros com `Content-Type: application/problem+json` e `Retry-After` em 429/503; cenários nomeados `quoteUnavailable`, `positionsNetworkError`, `balanceNetworkError`, `rateLimited(retryAfter)`, `insufficientBalance`, `redemptionExceeds`, `invalidAmount`, `invalidDateRange`, `emailAlreadyRegistered`, `validationFailed(field)`, `invalidCredentials`, `unauthenticated`, `internalError`, `delay(ms)`, `neverResponds`, `emptyPositions`, `emptyStatement`, `emptyHistory`, `historyWithGap`, `singlePoint`, `zeroVolume`, `quoteChangesTo520k`; contador de chamadas por rota (`requestLog`) para asserções de "exatamente uma operação"
- [X] T038 [P] Teste de contrato das fixtures em `web/tests/contract/fixtures.contract.test.ts`: `SwaggerParser.dereference('tests/contract/openapi-001.json')`; para cada item de `FIXTURE_REGISTRY` localiza `paths[path][method].responses[status].content[contentType].schema` e valida o corpo com `Ajv2020` + `ajv-formats` (`strict: false`); falha se a combinação não existir no OpenAPI, se algum corpo for inválido ou se algum dos 11 endpoints não tiver ao menos uma fixture de sucesso e, quando aplicável, de `problem+json`
- [X] T039 [P] Teste complementar em `web/tests/contract/client-schemas.contract.test.ts`: toda fixture de sucesso do registro é aceita pelo schema Zod correspondente em `src/infrastructure/schemas/` e toda fixture `problem+json` é aceita por `problemDetails` (detecta cliente mais estrito que o contrato)
- [X] T040 [P] Criar `web/tests/component/setup.ts`: `setupWorker(...handlers)` com `onUnhandledRequest: 'error'`, `worker.resetHandlers()` após cada teste; `web/tests/component/support/render.tsx` com `renderWithProviders(ui, { session?, scenarios?, initialPath?, now? })` (QueryClient novo com `retry: false`, `I18nProvider locale="pt-BR"`, store de sessão resetado, `createMemoryHistory`, container de teste com os gateways HTTP reais apontando para o MSW), `seedSession({ expiresInMs })`, `getRequestLog()`

### Interface base (mensagens, erros, queries, sessão, UI, rotas, shell)

- [X] T041 [P] Criar `web/src/interface/i18n/messages.ts` com constantes tipadas pt-BR: títulos das 9 telas, rótulos de campos, botões ("Entrar", "Criar conta", "Confirmar", "Cancelar", "Sair", "Atualizar agora", "Tentar de novo", "Ver como tabela", "Ver como gráfico", "Aplicar filtro"), avisos ("Depósito simulado: nenhum dinheiro real é movimentado", "Estimativa, não vinculante", "A compra usará a cotação do momento da confirmação; o resultado pode diferir levemente", explicação da venda de FR-037, explicação do spread de FR-031, "Um e-mail de confirmação será enviado"), estados ("carregando", "desatualizada", "indisponível", "alta", "queda", "estável", "não se aplica", "Sem registro entre {a} e {b}", "Nenhuma movimentação nos últimos 90 dias", "Você ainda não tem investimentos"), motivos de sessão ("Sua sessão expirou. Entre novamente para continuar.", "Conta criada. Entre para continuar.", "Confira saldo e extrato antes de tentar de novo")
- [X] T042 [P] Teste unitário em `web/tests/unit/interface/api-error-messages.test.ts`: para cada kind de `API_ERROR_KINDS`, `messageFor(error, context)` devolve string pt-BR não vazia sem `type`, `status`, `requestId`, `http`, `/v1`, `Bearer`; `RateLimited` interpola `retryAfterSeconds`; `InvalidAmount` muda com `context: 'buy'` ("pequeno demais…") vs `'deposit' | 'sell'`; `ValidationFailed` mapeia `name`/`email`/`password`/desconhecido para as mensagens de contracts/api-client.md; `hasRetryAction(kind)` verdadeiro para `QuoteUnavailable`, `InternalError`, `NetworkError`, `Timeout`, `ContractViolation`, `NotFound`
- [X] T043 [P] Implementar `web/src/interface/errors/api-error-messages.ts` (`messageFor`, `fieldMessageFor`, `hasRetryAction`, `linkFor(kind)` → `/login` para `EmailAlreadyRegistered`) seguindo a tabela "problem type → ApiError → mensagem" de contracts/api-client.md
- [X] T044 [P] Criar `web/src/interface/queries/query-keys.ts` (`balance: ['balance']`, `quoteCurrent: ['quote', 'current']`, `quoteHistory: ['quote', 'history']`, `positions: ['positions']`, `volumeDaily: ['volume', 'daily']`, `statement: (f) => ['statement', { from: f.from, to: f.to }]`) e `web/src/interface/queries/query-client.ts` (`createQueryClient({ onUnauthenticated })`: `queries.retry: (n, e) => n < 1 && isRetryable(e)`, `mutations.retry: 0`, `QueryCache.onError`/`MutationCache.onError` → `e.kind === 'Unauthenticated'` → `onUnauthenticated({ origin: 'query' | 'financial-mutation' })`, assinatura do `QueryCache` que invalida `['positions']` a cada sucesso de `['quote', 'current']`) e `declare module '@tanstack/react-query' { interface Register { defaultError: ApiError } }`
- [X] T045 Teste unitário da ponte em `web/tests/unit/interface/result-bridge.test.ts`: `toQueryFn(fn)` devolve `value` em `ok` e **lança o valor `ApiError`** (não `Error`) em `err`; `toMutationFn` idem; com `auth: true` chama `sessionController.ensureActive()` antes da porta e, se expirada, devolve `Unauthenticated` sem invocar a porta
- [X] T046 Implementar `web/src/interface/queries/result-bridge.ts` (`toQueryFn`, `toMutationFn`, `withSession`; único arquivo com `only-throw-error` desligado; cabeçalho explicando a justificativa do Princípio III)
- [X] T047 [P] Teste unitário do controlador de sessão em `web/tests/unit/interface/session-controller.test.ts` (store, storage, broadcast, queryClient e router falsos): `login()` grava store + storage e calcula `expiresAt` com margem; `logout()` limpa storage, store e `queryClient.clear()`, publica `logout`, navega `/login` com `replace`; `expire('expired')` com mutation financeira `pending` no `mutationCache` usa `reason: 'expired-during-operation'`; `ensureActive()` devolve `false` e dispara `expire` quando expirada; mensagem de outra aba executa a limpeza **sem** republicar; rehidratação ignora sessão com `expiresAt <= now`
- [X] T048 [P] Implementar `web/src/interface/session/session-store.ts` (Zustand: `{ token: string | null; expiresAt: number | null; status: 'anonymous' | 'authenticated' }`, `start()`, `clear()`, `createSessionStore(storage, now)` com rehidratação) e `web/src/interface/session/session-controller.ts` (`createSessionController({ store, storage, broadcast, queryClient, getRouter, now })` com `login`, `logout`, `expire(reason)`, `ensureActive`, `handleUnauthenticated(origin)`, `subscribeToOtherTabs()`; `FINANCIAL_MUTATION_KEYS = ['deposit', 'purchase', 'redemption']`)
- [X] T049 [P] Criar primitivos de UI (React Aria Components + Tailwind, estilos por `data-focus-visible`/`data-invalid`/`data-disabled`) em `web/src/interface/components/ui/`: `button.tsx`, `text-field.tsx` (Label, Input, Text description, FieldError com `aria-describedby`), `amount-field.tsx` (TextField com `inputMode="decimal"`, reformatação no blur via `formatAmountInput` quando válido, nunca `NumberField`), `date-field.tsx` (RAC `DateField` dd/mm/aaaa, valor como `CivilDate | undefined`), `dialog.tsx` (Modal + Dialog com `Heading`, foco preso, `Esc`, retorno de foco), `alert.tsx` (`role="alert"` para falha, `role="status"` para informação), `badge.tsx` (variantes `up`/`down`/`flat`/`current`/`stale` sempre com texto), `skeleton.tsx` (`aria-busy` + rótulo visualmente oculto), `table.tsx` (RAC Table com `caption`), `menu.tsx` (MenuTrigger/Menu/MenuItem), `link.tsx` (TanStack `Link` estilizado com `aria-current="page"`), `visually-hidden.tsx`
- [X] T050 [P] Criar componentes de feedback em `web/src/interface/components/feedback/`: `block-error.tsx` (props `error: ApiError`, `blockName`, `context?`, `onRetry?`; `role="alert"`; texto via `messageFor`; botão "Tentar de novo: {blockName}" só quando `onRetry` e `hasRetryAction`), `empty-state.tsx` (mensagem + link opcional), `loading-state.tsx` (skeleton + `aria-busy` + rótulo "Carregando {blockName}")
- [X] T051 Teste de componente em `web/tests/component/feedback/block-error.test.tsx`: para **cada** um dos 16 kinds renderiza mensagem não vazia sem detalhes técnicos (SC-005); botão de tentar de novo presente só nos kinds com ação; clique chama `onRetry` uma vez
- [X] T052 Criar a base do roteador em `web/src/interface/router/`: `protected-paths.ts` (`PROTECTED_PATHS = ['/', '/deposito', '/compra', '/venda', '/posicao', '/extrato', '/mercado'] as const`), `search-schemas.ts` (`loginSearch`: `redirect: z.enum(PROTECTED_PATHS).catch('/')`, `reason: z.enum(['expired', 'expired-during-operation', 'account-created']).optional().catch(undefined)`; `statementSearch`: `from`/`to` `z.iso.date().optional().catch(undefined)`; `noticeSearch`: `notice: z.literal('verify-operation').optional().catch(undefined)`), `guards.ts` (`requireSession(ctx)` → limpa store/queryClient e `throw redirect({ to: '/login', search: { redirect: pathnameOf(location) }, replace: true })` quando sem token ou expirada; `publicOnly(ctx)` → `redirect({ to: search.redirect ?? '/', replace: true })` com sessão válida; `pathnameOf` devolve `/` fora de `PROTECTED_PATHS`), `routes/root.tsx` (`createRootRouteWithContext<{ queryClient, sessionController, ports }>()`, `notFoundComponent`, `errorComponent: RootErrorScreen`), `routes/authenticated-layout.tsx` (pathless, `beforeLoad: requireSession`, componente `AppShell` + `Outlet`, `errorComponent: RouteErrorScreen`), `routes/login.ts`, `routes/register.ts` (`/cadastro`), `routes/dashboard.ts` (`/`), `routes/deposit.ts` (`/deposito`), `routes/buy.ts` (`/compra`), `routes/sell.ts` (`/venda`), `routes/positions.ts` (`/posicao`), `routes/statement.ts` (`/extrato`), `routes/market.ts` (`/mercado`) — cada um com `lazyRouteComponent(() => import('../../screens/<tela>/<tela>-screen'))`, `pendingComponent` com `LoadingState`, `errorComponent: RouteErrorScreen`, `validateSearch` quando aplicável, `strict: false` —, `router.ts` (`createAppRouter(context)` com `routeTree`, `defaultPreload: 'intent'`, `defaultPendingMs: 200`) e `declare module '@tanstack/react-router' { interface Register { router: AppRouter } }`
- [X] T053 Criar `web/src/interface/components/layout/use-page-title.ts` (`usePageTitle(title)` → `document.title = `${title} · Bitcoins``) e os módulos de tela com o esqueleto mínimo (export default de um componente com `<h1>` do título em `messages` e `usePageTitle`; o conteúdo é implementado na fase da respectiva história): `web/src/interface/screens/login/login-screen.tsx`, `register/register-screen.tsx`, `dashboard/dashboard-screen.tsx`, `deposit/deposit-screen.tsx`, `buy/buy-screen.tsx`, `sell/sell-screen.tsx`, `positions/positions-screen.tsx`, `statement/statement-screen.tsx`, `market/market-screen.tsx`; telas completas `not-found/not-found-screen.tsx` (mensagem + link para `/` com sessão ou `/login` sem) e `route-error/route-error-screen.tsx` (mensagem genérica pt-BR, nunca `error.message`, botão "Tentar de novo" → `router.invalidate()` + `reset()`, renderizada dentro do shell) e `route-error/root-error-screen.tsx` (última barreira: "Recarregar" + link `/login`)
- [X] T054 Criar o layout em `web/src/interface/components/layout/`: `app-shell.tsx` (skip link "Ir para o conteúdo", `header`, `nav`, `main id="conteudo"`), `header.tsx` (marca, slot `balance` à esquerda do botão "Sair" — ambos fora do menu compacto e visíveis em 360 px —, botão "Sair" chama `sessionController.logout()`), `main-nav.tsx` (`nav aria-label="Principal"`; ≥ 768 px links horizontais para as 7 telas com `aria-current="page"`; < 768 px RAC `Menu` acionado por botão "Menu" com os mesmos 7 itens)
- [X] T055 Criar a composição em `web/src/main/container.ts` (`buildContainer()`: store de sessão com `BrowserSessionStorage`, `createHttpClient({ getToken: () => store.getState().token })`, os 5 gateways, `BroadcastChannelSessionBroadcast`, `createQueryClient({ onUnauthenticated: controller.handleUnauthenticated })`, `createSessionController`, `createAppRouter(context)`) e `web/src/main/main.tsx` (`import '../interface/theme/tokens.css'`, `createRoot`, `StrictMode`, `QueryClientProvider`, `I18nProvider locale="pt-BR"`, `RouterProvider`, `controller.subscribeToOtherTabs()`); criar `web/src/interface/app-context.ts` (`AppPorts { auth, wallet, quote, investment, statement }` + `useAppPorts()`/`useSessionController()` via `useRouteContext` da rota raiz, para que `interface/` nunca importe `infrastructure/`)
- [X] T056 Teste de componente em `web/tests/component/layout/app-shell.test.tsx`: `nav` com 7 links e `href` corretos, `aria-current` no ativo; em viewport 360 px o slot de saldo e o botão "Sair" ficam visíveis fora do menu e `document.documentElement.scrollWidth <= clientWidth`; menu compacto abre por `Enter`, navega por setas e fecha por `Esc`; skip link foca `main`; sem token, montar uma rota protegida redireciona para `/login?redirect=<pathname>`
- [X] T057 [P] Teste de orçamento em `web/tests/build/bundle-budget.test.ts`: lê `web/dist/.vite/manifest.json`, soma o gzip de `index.html` + entry + `imports` estáticos recursivos e exige ≤ 220 kB; exige que nenhum chunk cujo nome ou conteúdo contenha `recharts` esteja entre os imports estáticos do entry (só em `dynamicImports`)
- [X] T058 [P] Criar suporte de E2E em `web/tests/e2e/support/`: `csp-fixture.ts` (`test` estendido: `page.on('console')` e `page.on('pageerror')` falham em `/Refused to|Content Security Policy/`; `addInitScript` que escuta `securitypolicyviolation` e acumula em `window.__cspViolations`; `afterEach` assere lista vazia), `msw.ts` (`createWorkerFixture` do `@msw/playwright` 0.7.0 com os `handlers` de `tests/msw` e helper `useScenario(worker, ...)`), `session.ts` (`loginViaUi(page, { email, password })`, `expectAnonymous(page)`), `a11y.ts` (`expectNoAxeViolations(page)` com tags `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`), `viewport.ts` (`expectNoHorizontalScroll(page)`, `VIEWPORTS = { mobile: 360×800, desktop: 1280×800 }`)
- [X] T059 [P] Criar `web/nginx/default.conf` (`listen 8080`; `root /usr/share/nginx/html`; `resolver 127.0.0.11 valid=10s; set $api http://api:3000;` `location /v1/ { proxy_pass $api; proxy_set_header Host $host; X-Forwarded-For $proxy_add_x_forwarded_for; X-Real-IP $remote_addr; X-Forwarded-Proto $scheme; }`; `location /assets/ { expires 1y; add_header Cache-Control "public, immutable" always; }`; `location = /index.html { add_header Cache-Control "no-store" always; }`; `location / { try_files $uri /index.html; }`; `add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;` `X-Content-Type-Options nosniff`; `Referrer-Policy no-referrer`), `web/Dockerfile` (estágio `build`: `node:24-bookworm-slim`, `corepack enable`, `pnpm install --frozen-lockfile`, `pnpm build`; estágio `runtime`: `nginxinc/nginx-unprivileged:stable-alpine`, copia `dist/` e `nginx/default.conf`, `EXPOSE 8080`, usuário não-root) e `web/.dockerignore`
- [X] T060 Editar o compose da raiz: em `docker-compose.yml` adicionar o serviço `web` (`build: ./web`, `ports: ['8080:8080']`, `depends_on: { api: { condition: service_healthy } }`, `healthcheck: wget --spider -q http://127.0.0.1:8080/`, `restart: unless-stopped`) e **remover** `ports: ['3000:3000']` do serviço `api`; em `docker-compose.dev.yml` adicionar `ports: ['127.0.0.1:3000:3000']` ao serviço `api`; criar `docker-compose.e2e.yml` com apenas `web` (`depends_on: !reset []`, `volumes: ['./web/dist:/usr/share/nginx/html:ro']`); nenhuma outra alteração no backend
- [X] T061 Teste E2E de cabeçalhos em `web/tests/e2e/security-headers.spec.ts` (tag `@security`, usa `csp-fixture`): `GET /` devolve `Content-Security-Policy` contendo `script-src 'self'` e `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` em `index.html`; `GET /extrato` devolve 200 com o `index.html`; um asset de `/assets/` devolve `Cache-Control: public, immutable`; a página inicial carrega sem violação de CSP

**Checkpoint**: `pnpm --dir web test:unit` verde (domínio, infraestrutura, contrato das fixtures),
`test:component` verde (shell e block-error), `test:budget` verde, `test:e2e --grep @security`
verde atrás do nginx do compose; `lint` acusa import proibido entre camadas quando provocado.

---

## Phase 3: User Story 1 - Cadastro, login e sessão (Priority: P1) 🎯 MVP

**Goal**: visitante cria conta e entra automaticamente; cliente entra, sai e tem a sessão
expirada detectada no instante exato (timer, foco, bfcache, 401), com retorno à tela de origem e
sem reenvio de operação financeira.

**Independent Test**: cadastrar conta nova e chegar ao Dashboard (título "Dashboard"); sair;
entrar de novo; abrir `/posicao` sem sessão e ser devolvido a ela após o login; forçar a
expiração com timers falsos e verificar aviso, Login e retorno à tela de origem; "voltar" e
segunda aba após "Sair" não mostram tela autenticada.

### Tests for User Story 1 (escrever primeiro; devem falhar)

- [X] T062 [P] [US1] Teste unitário do caso de uso em `web/tests/unit/application/register-and-login.test.ts`: `register` ok + `login` ok → `ok({ session })`; `register` err → `err(registerError)`; `login` err após cadastro → `err({ kind: 'LoginAfterRegisterFailed', cause })`; a senha não é retida no resultado
- [X] T063 [P] [US1] Testes unitários dos schemas de formulário em `web/tests/unit/interface/forms/register-schema.test.ts` e `login-schema.test.ts`: nome vazio recusado, 120 caracteres aceito, 121 recusado; e-mail inválido recusado; senha de 7 recusada, 8 e 128 aceitas, 129 recusada; confirmação diferente → erro em `passwordConfirmation`; login exige e-mail válido e senha não vazia; mensagens pt-BR
- [X] T064 [P] [US1] Teste de componente em `web/tests/component/screens/login-screen.test.tsx`: credenciais corretas → sessão iniciada e navegação para `search.redirect ?? '/'` com `replace`; `invalidCredentials` → uma única mensagem "E-mail ou senha incorretos" em `role="alert"` sem marcar campo, idêntica para e-mail inexistente e senha errada; `rateLimited(30)` → mensagem com "30 segundos"; `reason=expired`, `reason=expired-during-operation` e `reason=account-created` exibem o aviso correspondente; `redirect` inválido (`/evil`, `https://x`) cai em `/`; com sessão válida a tela redireciona para `redirect ?? '/'`; `redirect=/compra` + `reason=expired-during-operation` navega com `search.notice = 'verify-operation'`; campo de senha com `autoComplete="current-password"`; a URL nunca contém o token
- [X] T065 [P] [US1] Teste de componente em `web/tests/component/screens/register-screen.test.tsx`: erros de formato por campo antes do envio (nome vazio, 121 chars, e-mail inválido, senha 7 e 129, confirmação diferente) com botão de envio bloqueado enquanto houver erro; `validationFailed('email')` da API → mensagem junto ao campo `email` com os demais valores preservados; `emailAlreadyRegistered` → mensagem com link para `/login`; sucesso → login automático → navega para `/` com `replace`; sucesso + login falhando → `/login?reason=account-created`; e-mail enviado como digitado (maiúsculas preservadas); nenhuma requisição enviada enquanto houver erro de formato
- [X] T066 [P] [US1] Teste de componente em `web/tests/component/session/session-expiry.test.tsx` (timers falsos): sessão com 10 s restantes → no instante exato navega para `/login?reason=expired&redirect=<pathname>`, `sessionStorage` vazio e `queryClient.getQueryCache().getAll()` vazio; `visibilitychange` para visível após o prazo dispara o mesmo fluxo sem esperar o timer; 401 `unauthenticated` em qualquer query dispara o fluxo com `redirect` da tela atual; mutation financeira (`mutationKey: ['deposit']`) pendente no instante da expiração → `reason=expired-during-operation`, nenhuma segunda requisição no `requestLog` e, após novo login, `/deposito?notice=verify-operation` exibe a orientação; `publicOnly` em `/login` com sessão válida redireciona
- [X] T067 [P] [US1] Teste de componente em `web/tests/component/session/logout.test.tsx`: "Sair" no cabeçalho limpa `sessionStorage`, esvazia o `QueryClient`, publica `{ type: 'logout' }` no `BroadcastChannel('session')` e navega para `/login` com `replace` e sem `redirect`; mensagem `logout` recebida de outra aba executa a limpeza sem republicar; após sair, montar `/` redireciona para `/login?redirect=%2F` sem renderizar dado algum
- [X] T068 [P] [US1] Teste E2E em `web/tests/e2e/stories/us1-auth-session.spec.ts` (MSW via `@msw/playwright`, `csp-fixture`): cadastro → Dashboard com título "Dashboard"; login com credenciais inválidas → mensagem única; `/posicao` sem sessão → `/login?redirect=%2Fposicao` → após login abre `/posicao`; expiração (sessão semeada com `expiresAt` curto) → aviso e Login → após login volta a `/extrato`
- [X] T069 [P] [US1] Teste E2E em `web/tests/e2e/session.spec.ts` (tag `@session`, SC-009): após "Sair", `sessionStorage` vazio (`page.evaluate`), `page.goBack()` permanece em `/login` sem dados; segunda aba (`context.newPage()`) aberta antes do logout, ao interagir após o logout, vai para `/login` sem exibir saldo; novo login com outra conta não mostra nenhum dado da anterior (saldo e nome diferentes nas fixtures)

### Implementation for User Story 1

- [X] T070 [P] [US1] Implementar `web/src/application/use-cases/register-and-login.ts` (`registerAndLogin({ auth }, { name, email, password }): Promise<Result<{ session: LoginSession }, ApiError | { kind: 'LoginAfterRegisterFailed'; cause: ApiError }>>`)
- [X] T071 [P] [US1] Implementar `web/src/interface/forms/register-schema.ts` (`name`: `trim().min(1).max(120)`; `email`: `z.email()`; `password`: `min(8).max(128)`; `passwordConfirmation` com `refine` igual à senha, erro em `passwordConfirmation`; mensagens pt-BR de `messages.ts`) e `web/src/interface/forms/login-schema.ts` (`email: z.email()`, `password: min(1)`)
- [X] T072 [US1] Implementar `web/src/interface/screens/login/login-screen.tsx`: RHF + `zodResolver(loginSchema)`, `TextField` e-mail (`autoComplete="email"`) e senha (`type="password"`, `autoComplete="current-password"`), banner por `reason` (`role="status"`), `useMutation` com `toMutationFn(ports.auth.login)` → `sessionController.login(session)` → `navigate({ to: search.redirect, search: notice condicional, replace: true })`; `InvalidCredentials` → `Alert role="alert"` sem campo; demais kinds via `messageFor`; botão desabilitado enquanto `isPending`; `publicOnly` em `beforeLoad` da rota `routes/login.ts`
- [X] T073 [US1] Implementar `web/src/interface/screens/register/register-screen.tsx`: RHF + `zodResolver(registerSchema)` com `mode: 'onTouched'`, quatro `TextField` (senha e confirmação `autoComplete="new-password"`), `useMutation` com `toMutationFn(() => registerAndLogin(ports, values))`; `ValidationFailed` → `setError(field, { message: fieldMessageFor(field) })` preservando valores; `EmailAlreadyRegistered` → `Alert` com link `/login`; `LoginAfterRegisterFailed` → `navigate({ to: '/login', search: { reason: 'account-created' }, replace: true })`; sucesso → `sessionController.login` + `navigate({ to: '/', replace: true })`; `publicOnly` em `routes/register.ts`
- [X] T074 [US1] Implementar `web/src/interface/session/use-session-expiry.ts` (hook usado no `authenticated-layout`): `setTimeout(remainingMs)` recriado a cada mudança de `expiresAt`; listeners `visibilitychange` (visível), `focus` e `pageshow` (`persisted`) que chamam `sessionController.ensureActive()`; limpeza no unmount
- [X] T075 [US1] Integrar no `web/src/interface/router/routes/authenticated-layout.tsx` o `useSessionExpiry()` e no `web/src/interface/components/layout/header.tsx` o botão "Sair" → `sessionController.logout()`; em `web/src/main/main.tsx` garantir `subscribeToOtherTabs()`; na expiração o desmonte do layout fecha qualquer diálogo aberto (sem estado de UI fora do layout)
- [X] T076 [US1] Implementar o aviso `notice=verify-operation` como componente compartilhado `web/src/interface/components/feedback/verify-operation-notice.tsx` (`role="status"`, texto "Confira saldo e extrato antes de tentar de novo") lido de `useSearch()` e **montá-lo já nos esqueletos** de `web/src/interface/screens/deposit/deposit-screen.tsx`, `buy/buy-screen.tsx` e `sell/sell-screen.tsx` criados em T053, logo abaixo do `<h1>`; as fases US3/US5/US7 preservam esse ponto de montagem ao implementar as telas

**Checkpoint**: US1 funciona e é testável de forma independente: cadastro, login, sair,
expiração e retorno à tela de origem, com `test:component` e `test:e2e --grep us1|@session` verdes.

---

## Phase 4: User Story 4 - Saldo sempre visível (Priority: P1)

**Goal**: saldo em reais no cabeçalho de todas as telas autenticadas, igual ao devolvido pela
API após cada operação (sem nova consulta), reconsultado a cada navegação e com estado
"desatualizado" explícito quando a consulta falha.

**Independent Test**: com sessão válida, o cabeçalho mostra `R$ 180,00` vindo do MSW; navegar
de `/` para `/extrato` dispara nova chamada a `GET /v1/balance`; `setQueryData` com saldo de uma
operação reflete imediatamente sem chamada; falha com dado anterior mostra "desatualizado
(último: R$ 180,00)" + tentar de novo; falha sem dado anterior mostra aviso; nada disso rola
horizontalmente em 360 px.

### Tests for User Story 4

- [X] T077 [P] [US4] Teste de componente em `web/tests/component/layout/balance-indicator.test.tsx`: estado carregando (`aria-busy`); valor `R$ 180,00` em `role="status" aria-live="polite"`; `balanceNetworkError` após sucesso → texto "desatualizado (último: R$ 180,00)" + botão "Tentar de novo: saldo" que refaz **apenas** `['balance']` (requestLog); erro sem dado anterior → "Não foi possível consultar o saldo" + tentar de novo; `queryClient.setQueryData(['balance'], …)` atualiza o texto sem nova requisição; navegação entre duas rotas protegidas gera nova chamada a `GET /v1/balance`; 360 px sem rolagem horizontal
- [X] T078 [P] [US4] Teste E2E em `web/tests/e2e/stories/us4-balance.spec.ts`: cabeçalho mostra o saldo em `/`, `/extrato` e `/mercado`; ao navegar, o número de chamadas a `/v1/balance` aumenta; cenário de falha mostra "desatualizado" e nunca o valor antigo como atual; viewport 360 px mantém saldo e "Sair" visíveis

### Implementation for User Story 4

- [X] T079 [US4] Implementar `web/src/interface/queries/use-balance.ts`: `useQuery({ queryKey: queryKeys.balance, queryFn: toQueryFn(ports.wallet.getBalance, { auth: true }), staleTime: 0 })` expondo estado discriminado `{ status: 'loading' } | { status: 'current', balance } | { status: 'stale', balance, error } | { status: 'unavailable', error }` + `refetch`; função utilitária `setBalance(queryClient, balance)` usada pelas mutations financeiras
- [X] T080 [US4] Implementar `web/src/interface/components/layout/balance-indicator.tsx` (rótulo "Saldo disponível", `role="status"`, `aria-live="polite"`, badge "desatualizado" com texto, botão "Tentar de novo: saldo" → `refetch`) e renderizá-lo no slot `balance` de `header.tsx`
- [X] T081 [US4] Em `web/src/interface/router/routes/authenticated-layout.tsx`, assinar `router.subscribe('onResolved')` para `queryClient.invalidateQueries({ queryKey: queryKeys.balance })` a cada navegação concluída (FR-013), com cancelamento no unmount

**Checkpoint**: US1 + US4 funcionam; o saldo acompanha a navegação e as fontes de atualização.

---

## Phase 5: User Story 2 - Dashboard (Priority: P1)

**Goal**: visão geral com quatro blocos independentes (resumo da carteira, gráfico 24 h, volume
do dia, últimas 5 movimentações), cada um com carregamento, vazio, erro e "tentar de novo"
próprios; cotação atualizada a cada 60 s com estado `current | stale | unavailable`.

**Independent Test**: com as fixtures padrão, o resumo mostra saldo R$ 180,00, investido
R$ 500,00, bruto R$ 550,00, resultado +R$ 50,00 e +10,00%; `quoteUnavailable` afeta só resumo
(parte de investimentos) e gráfico; `positionsNetworkError` mantém o saldo e "tentar de novo"
reconsulta só a posição; 7 movimentações → 5 mais recentes; 10 min com timers falsos → ≥ 9
chamadas à cotação.

### Tests for User Story 2

- [X] T082 [P] [US2] Testes unitários em `web/tests/unit/domain/wallet-summary.test.ts` (SC-011): (1000,00 → 1012,34) = `result +1234n`, `variationBp 123n`; (1000,00 → 987,61) = `−1239n`, `−124n`; (500,00 → 550,00) = `+1000n`; (500+240 → 550+300) = `740,00 / 850,00 / +110,00`; lista vazia → `null`; `direction` `up`/`down`/`flat` (zero exato → `flat`, `0n`); somas exatas sem `number`
- [X] T083 [P] [US2] Testes unitários em `web/tests/unit/domain/statement-order.test.ts`: `sortNewestFirst` inverte a ordem da API preservando desempate por `id`; `latest(entries, 5)` com 7 entradas devolve as 5 mais recentes; com 3 devolve 3; não muta a entrada
- [X] T084 [P] [US2] Testes unitários em `web/tests/unit/domain/quote-history-grid.test.ts`: 144 pontos contíguos → 144 slots sem `null`; 140 pontos com lacuna de 40 min → 144 slots com 4 `null` consecutivos; 1 ponto → 1 slot; vazio → `[]`; não usa `Date.now()` (teste com relógio falso em outra data); `toChartPoints` usa `Number(cents) / 100` só em `buy`/`sell` e mantém `source: HistoryPoint | null`; `toTableRows` gera linha de lacuna "Sem registro entre 13:10 e 13:50" apenas entre vizinhos com Δ > 10 min; nenhum ponto fora do intervalo devolvido
- [X] T085 [P] [US2] Teste de componente em `web/tests/component/queries/use-current-quote.test.tsx` (timers falsos, SC-010): estado `loading` → `current` com `buyPrice`, `sellPrice`, `quotedAt`; avanço de 10 min com aba visível → ≥ 9 chamadas a `GET /v1/quotes/current`; `document.hidden = true` interrompe o intervalo; falha após sucesso → `stale` mantendo os valores anteriores e `error`; falha sem dado → `unavailable`; `refresh()` chama imediatamente; sucesso da cotação invalida `['positions']` (nova chamada a `GET /v1/investments`)
- [X] T086 [P] [US2] Teste de componente em `web/tests/component/blocks/wallet-summary.test.tsx`: cenário 1 (R$ 180,00 / R$ 500,00 / R$ 550,00 / +R$ 50,00 / +10,00% com texto "alta"); cenário 2 (+1,23% e +R$ 12,34; −1,24% e −R$ 12,39 com "queda"); `emptyPositions` → só saldo + convite com link `/compra`; `quoteUnavailable` → saldo visível e aviso de cotação nos totais com tentar de novo; `positionsNetworkError` → saldo visível, aviso genérico, "Tentar de novo: posição" refaz só `GET /v1/investments` (requestLog sem nova chamada a `/v1/balance`); rótulo "derivado da posição atual" e horário da cotação ao lado; `quoteUnavailable` **após** posição carregada (estado `stale`) → totais mantidos com o horário da posição e badge "desatualizada", sem aviso no lugar dos valores
- [X] T087 [P] [US2] Teste de componente em `web/tests/component/blocks/quote-chart.test.tsx`: 144 pontos → duas séries (`compra`, `venda`) com legenda textual; `historyWithGap` → `null` nos slots (sem interpolação; o `path` da linha é interrompido); "Ver como tabela" alterna (`aria-pressed`) para tabela com 140 linhas + 1 linha de lacuna "Sem registro entre 13:10 e 13:50" e volta ao gráfico devolvendo o foco; `singlePoint` → 1 ponto e tabela de 1 linha; `emptyHistory` → "Nenhum registro nas últimas 24 horas" sem gráfico; `quoteUnavailable` não afeta o histórico; valores do tooltip e da tabela usam `formatMoney` (ex.: `R$ 500.000,00`), eixo de tempo em HH:mm BRT
- [X] T088 [P] [US2] Testes de componente em `web/tests/component/blocks/daily-volume.test.tsx` (`0,00300000 BTC comprados`, `0,00050000 BTC vendidos`, data `30/10/2026`; `zeroVolume` → `0,00000000 BTC`; erro → block-error com tentar de novo só deste bloco) e `web/tests/component/blocks/recent-entries.test.tsx` (7 → 5 mais recentes na ordem correta com link "Ver extrato"; `emptyStatement` → mensagem + link `/deposito`; ≤ 5 → todas + link; erro → block-error)
- [X] T089 [P] [US2] Teste de componente em `web/tests/component/screens/dashboard-screen.test.tsx`: os quatro blocos renderizam de forma independente (`quoteUnavailable` → só resumo-investimentos e gráfico em aviso; volume e movimentações normais); "tentar de novo" de um bloco não gera requisições dos outros (requestLog); título "Dashboard"; 360 px sem rolagem horizontal
- [X] T090 [P] [US2] Teste E2E em `web/tests/e2e/stories/us2-dashboard.spec.ts`: cenários 1, 3, 4, 6 e 9 da US2 contra o nginx do compose com MSW; alternância gráfico ↔ tabela por teclado

### Implementation for User Story 2

- [X] T091 [P] [US2] Implementar `web/src/domain/wallet-summary.ts` (`summarize(investments): WalletSummary | null` com `totalInvested`, `currentGrossValue`, `result`, `variationBp = divideFloor((gross − invested) × 10_000n, invested)` ou `undefined` se `invested = 0n`, `direction`), `web/src/domain/statement-order.ts` (`sortNewestFirst`, `latest`) e `web/src/domain/quote-history-grid.ts` (`SLOT_MS = 600_000`, `buildSlots(points): ChartSlot[]`, `toChartPoints(slots): ChartPoint[]`, `toTableRows(points): (PointRow | GapRow)[]`)
- [X] T092 [P] [US2] Implementar `web/src/interface/queries/use-current-quote.ts` (`refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`, estado `loading | current | stale | unavailable` derivado de `data`/`isError`, `refresh = () => refetch()`), `use-quote-history.ts` e `use-daily-volume.ts` (`staleTime: 0`, `refetchOnMount: 'always'`, `refetchOnWindowFocus: false`, `placeholderData: keepPreviousData`, `refresh`), `use-positions.ts` (estado discriminado + `refetch`), `use-statement.ts` (`queryKeys.statement(filter)`, `placeholderData: keepPreviousData`)
- [X] T093 [P] [US2] Implementar `web/src/interface/components/blocks/quote-panel.tsx` (props `mode: 'both' | 'sell' | 'buy'`; exibe preço(s), "às HH:mm" com data completa em texto oculto quando não é hoje, badge `current`/`stale` com texto, botão "Atualizar agora", `BlockError` em `unavailable`; motivo do `stale` via `messageFor`)
- [X] T094 [US2] Implementar `web/src/interface/components/blocks/wallet-summary.tsx`: usa `useBalance` e `usePositions` de forma independente; saldo sempre que disponível; totais via `summarize` com `formatMoney`/`formatSignedMoney`/`formatBasisPoints` + badge de direção com texto; rótulo "derivado da posição atual às HH:mm" (`position.quote.quotedAt`); vazio → convite com `Link to="/compra"`; erro de posição → `BlockError blockName="posição"` com `onRetry` que refaz só `['positions']`; erro de saldo → idem para `['balance']`
- [X] T095 [P] [US2] Implementar `web/src/interface/components/blocks/quote-chart.tsx` (Recharts `LineChart` com `accessibilityLayer`, duas `Line` `connectNulls={false}` com `strokeDasharray` distinto, `XAxis` `tickFormatter` HH:mm BRT, `Tooltip` com `formatMoney(source)`; exportado como default para `React.lazy`), `web/src/interface/components/blocks/quote-table.tsx` (RAC `Table` com colunas Horário / Compra / Venda e linhas de lacuna com `colSpan` e texto "Sem registro entre …"), `web/src/interface/components/blocks/chart-or-table.tsx` (`useQuoteHistory`; RAC `ToggleButtonGroup` "Ver como gráfico"/"Ver como tabela" com `aria-pressed`; `Suspense` + `lazy(() => import('./quote-chart'))`; vazio → `EmptyState`; erro → `BlockError blockName="gráfico"`; botão "Atualizar")
- [X] T096 [P] [US2] Implementar `web/src/interface/components/blocks/daily-volume.tsx` (`useDailyVolume`; "{btc} comprados" / "{btc} vendidos" em `dd/mm/aaaa`; `BlockError blockName="volume do dia"`) e `web/src/interface/components/blocks/recent-entries.tsx` (`useStatement({})` + `latest(sortNewestFirst(entries), 5)`; lista com tipo, data/hora, valor; link "Ver extrato" → `/extrato`; vazio → `EmptyState` com link `/deposito`; `BlockError blockName="últimas movimentações"`)
- [X] T097 [US2] Implementar `web/src/interface/screens/dashboard/dashboard-screen.tsx` com `usePageTitle`, `h1` "Dashboard" e as quatro `section` (cada uma com `aria-labelledby`): `WalletSummary`, `ChartOrTable`, `DailyVolume`, `RecentEntries`; nenhuma query compartilhada de forma que um erro derrube outro bloco

**Checkpoint**: Dashboard completo e independente; US1, US4 e US2 verdes.

---

## Phase 6: User Story 3 - Depósito (Priority: P1)

**Goal**: cliente informa valor pt-BR, confirma uma única vez e vê o resultado oficial
(valor, novo saldo, aviso de e-mail), com aviso de depósito simulado, trava anti-duplo-clique e
`OutcomeUnknown` sem reenvio.

**Independent Test**: com saldo R$ 50,00, depositar "1.234,56" → sucesso com "R$ 1.234,56" e
novo saldo "R$ 1.284,56" no resultado e no cabeçalho sem nova consulta; "10,005", "0", "-5",
vazio → erro junto ao campo sem requisição; duplo clique → exatamente 1 `POST /v1/deposits`;
`neverResponds` → orientação de conferir saldo e extrato sem reenvio.

### Tests for User Story 3

- [X] T098 [P] [US3] Teste unitário em `web/tests/unit/interface/forms/amount-schema.test.ts`: cada `AmountInputError` vira a mensagem pt-BR correta ("Informe um valor", "Use no máximo 2 casas decimais", "Informe um valor maior que zero", "Use o formato 1.234,56", "Valor grande demais"); saída transformada é `Money`
- [X] T099 [P] [US3] Teste de componente em `web/tests/component/queries/use-financial-mutation.test.tsx`: dois `mutate()` em sequência síncrona geram **uma** requisição (trava por `isPending` + ref); `onSuccess` grava `['balance']` com o `balance` da resposta sem chamar `GET /v1/balance` e invalida as chaves configuradas; `neverResponds` → após 15 s estado `unknown` (`OutcomeUnknown`) e nenhuma nova requisição; erro 4xx → estado `refused` com `error` e `['balance']` inalterado; `mutationKey` é uma das `FINANCIAL_MUTATION_KEYS`; desmontar o componente (navegar) com a mutation pendente e deixar a resposta chegar → `['balance']` atualizado com o `balance` da resposta, invalidações disparadas e nenhum segundo POST (Edge Case "resposta chega depois de mudar de tela")
- [X] T100 [P] [US3] Teste de componente em `web/tests/component/screens/deposit-screen.test.tsx`: aviso visível "Depósito simulado…" (FR-022); cenário 1 (resultado com `R$ 1.234,56`, saldo `R$ 1.284,56` igual à fixture, aviso de e-mail, cabeçalho atualizado sem chamada a `/v1/balance`); cenário 2 (`10,005`, `0`, `-5`, vazio → mensagem junto ao campo via `aria-describedby`, nenhuma requisição); cenário 3 (`1.000.000,00` aceito e reformatado); cenário 4 (duplo clique → 1 requisição e botão desabilitado até a resposta); cenário 5 (`neverResponds` → orientação FR-052, sem reenvio); `invalidAmount` da API → mensagem junto ao campo; `rateLimited` → mensagem e botão reabilitado; `notice=verify-operation` exibe o aviso; resultado em `role="status"` anunciado uma vez
- [X] T101 [P] [US3] Teste E2E em `web/tests/e2e/stories/us3-deposit.spec.ts`: cenários 1, 2, 4 e 6 da US3 + aviso `notice=verify-operation` após expiração durante depósito (sessão semeada curta + `delay`)

### Implementation for User Story 3

- [X] T102 [P] [US3] Implementar `web/src/interface/forms/amount-schema.ts` (`amountSchema = z.string().transform((s, ctx) => parseAmountPtBr(s) …)` com `ctx.addIssue` por `AmountInputError` → mensagem de `messages.ts`; saída `Money`)
- [X] T103 [P] [US3] Implementar `web/src/interface/queries/use-financial-mutation.ts` (`useFinancialMutation({ mutationKey, mutationFn, invalidate })`: `useMutation` com `retry: 0`, `useRef` de pendência que ignora `mutate` repetido, `onSuccess` **declarado nas opções do `useMutation`** (não no `mutate()`, para disparar mesmo após o unmount) → `setBalance(queryClient, result.balance)` + `invalidateQueries` das chaves; estado exposto `idle | pending | success(result) | refused(error) | unknown`) e `web/src/interface/queries/use-deposit.ts` (`mutationKey: ['deposit']`, `toMutationFn(ports.wallet.deposit, { auth: true })`, invalida `['statement']`)
- [X] T104 [P] [US3] Implementar `web/src/interface/components/blocks/operation-result.tsx` (cartão `role="status"` com título, lista de pares rótulo/valor passados por props — já formatados a partir da resposta —, aviso "Um e-mail de confirmação será enviado", botão "Nova operação" que limpa o formulário; nunca recebe valores locais)
- [X] T105 [US3] Implementar `web/src/interface/screens/deposit/deposit-screen.tsx`: `usePageTitle`, `Alert role="status"` com o aviso de depósito simulado, `VerifyOperationNotice`, RHF + `zodResolver(z.object({ amount: amountSchema }))`, `AmountField`, botão "Confirmar depósito" desabilitado em `pending`; `success` → `OperationResult` com `formatMoney(result.amount)`, `formatMoney(result.balance)`, `formatDateTime(result.occurredAt)`; `refused` → `InvalidAmount` junto ao campo (`setError`), demais via `Alert` com `messageFor(error, 'deposit')`; `unknown` → `Alert role="alert"` com a mensagem de `OutcomeUnknown` e links para `/` e `/extrato`

**Checkpoint**: fluxo de depósito completo com saldo do cabeçalho atualizado (US4 integrada).

---

## Phase 7: User Story 5 - Compra de bitcoin (Priority: P1)

**Goal**: cliente vê saldo e cotação de venda com horário, informa valor, revisa prévia
truncada em 8 casas (recalculada a cada cotação), confirma uma vez e vê o resultado oficial;
prévia e confirmação indisponíveis sem cotação válida.

**Independent Test**: saldo R$ 1.000,00 e cotação de venda R$ 500.000,00 (13:10) → "500,00"
gera prévia 0,00100000 BTC; cotação muda para R$ 520.000,00 (13:11) → prévia 0,00096153 BTC
sem ação; confirmar → resultado igual à fixture e saldo do cabeçalho atualizado; `100,01` com
saldo R$ 100,00 → "Saldo insuficiente"; `quoteUnavailable`/`stale` → prévia indisponível.

### Tests for User Story 5

- [X] T106 [P] [US5] Testes unitários em `web/tests/unit/domain/preview.test.ts` (SC-011): `estimateBuy(100,00; 350.000,00) = 28571n` satoshis (truncado); `estimateBuy(500,00; 500.000,00) = 100000n`; `estimateBuy(500,00; 520.000,00) = 96153n`; `estimateSell(100,00; 350.000,00) = 28572n` (para cima); `estimateSell(700,00; 350.000,00) = 200000n` exato; compra abaixo de 1 satoshi → `0n` permitido; propriedade com `fast-check`: `estimateSell ≥ estimateBuy` para os mesmos operandos
- [X] T107 [P] [US5] Teste de componente em `web/tests/component/blocks/preview-dialog.test.tsx`: abre como diálogo modal com `Heading`, foco entra e `Esc` cancela devolvendo o foco; exibe valor, cotação usada com horário, estimativa com rótulo "estimativa, não vinculante" e o aviso de FR-025; ao mudar a cotação (`quoteChangesTo520k` + `refresh`) a estimativa e o horário mudam sem ação; quando a cotação vira `stale`/`unavailable` o diálogo fecha e a tela mostra o aviso com tentar de novo; "Confirmar" duas vezes → `onConfirm` uma vez e botão desabilitado
- [X] T108 [P] [US5] Teste de componente em `web/tests/component/screens/buy-screen.test.tsx`: cenários 1–10 da US5 (prévia `0,00100000 BTC`; `0,00028571 BTC`; resultado oficial com valor, BTC, cotação, data/hora BRT e novo saldo iguais à fixture e cabeçalho atualizado sem `GET /v1/balance`; resultado com quantidade diferente da prévia exibido como sucesso; recálculo para `0,00096153 BTC` às 13:11; `insufficientBalance` → mensagem específica e cabeçalho inalterado; `invalidAmount` da API → "pequeno demais…"; `quoteUnavailable` → prévia e botão indisponíveis com mensagem e tentar de novo, voltando ao normal após sucesso; duplo clique → 1 `POST /v1/purchases`; `neverResponds` → orientação FR-052 incluindo posição); saldo `R$ 0,00` → link para `/deposito`; `notice=verify-operation`
- [X] T109 [P] [US5] Teste de componente em `web/tests/component/session/expiry-with-preview.test.tsx` (US1 cenário 12, timers falsos): prévia aberta e sessão expirando → diálogo fecha no instante exato, navegação para `/login?reason=expired&redirect=%2Fcompra`, nenhuma requisição a `/v1/purchases`; após novo login, `/compra` abre com o campo vazio
- [X] T110 [P] [US5] Teste E2E em `web/tests/e2e/stories/us5-buy.spec.ts`: cenários 1, 3, 6, 8 e 9 da US5 e o cenário 12 da US1 (expiração com prévia aberta)

### Implementation for User Story 5

- [X] T111 [P] [US5] Implementar `web/src/domain/preview.ts` (`estimateBuy(amount, sellPrice): BitcoinAmount` = `divideTrunc(amount.cents × 100_000_000n, sellPrice.cents)`; `estimateSell(amount, buyPrice)` = `divideCeil(...)`; `OperationPreview { amount, quotePrice, quotedAt, estimatedBtc, binding: false }`; `buildBuyPreview`, `buildSellPreview`)
- [X] T112 [P] [US5] Implementar `web/src/interface/queries/use-purchase.ts` (`useFinancialMutation({ mutationKey: ['purchase'], mutationFn: toMutationFn(ports.investment.purchase, { auth: true }), invalidate: [positions, statement, volumeDaily] })`)
- [X] T113 [US5] Implementar `web/src/interface/components/blocks/preview-dialog.tsx`: RAC `Modal`/`Dialog` controlado; props `kind: 'buy' | 'sell'`, `amount`, `quote` (do `useCurrentQuote`), `onConfirm`, `onCancel`, `isPending`; `useMemo` recalcula a prévia a cada `quote` (FR-048); `useEffect` fecha quando `quote.status !== 'current'` (FR-050); rótulo "estimativa, não vinculante", aviso de FR-025/FR-036, horário da cotação; botão "Confirmar" desabilitado em `isPending`
- [X] T114 [US5] Implementar `web/src/interface/screens/buy/buy-screen.tsx`: `usePageTitle`, `VerifyOperationNotice`, bloco de saldo (`useBalance`; `R$ 0,00` → link "Depositar"), `QuotePanel mode="sell"`, RHF + `amountSchema`, botão "Ver prévia" desabilitado quando `quote.status !== 'current'` com `Alert` explicativo e "Tentar de novo"; submissão abre `PreviewDialog`; confirmação → `usePurchase().mutate`; `success` → `OperationResult` com `amountInvested`, `btcAmount`, `price`, `purchasedAt`, `balance` da resposta; `refused` → `InsufficientBalance`/`QuoteUnavailable` em `Alert`, `InvalidAmount` junto ao campo com `messageFor(error, 'buy')`; `unknown` → orientação com links para `/`, `/posicao`, `/extrato`

**Checkpoint**: MVP completo (US1, US4, US2, US3, US5): cadastro → depósito → compra com
saldo e Dashboard consistentes.

---

## Phase 8: User Story 6 - Posição dos investimentos (Priority: P2)

**Goal**: lista FIFO dos investimentos ativos com valores exatamente como devolvidos, totais
no rodapé, direção por texto, explicação do spread e reconsulta a cada atualização de cotação.

**Independent Test**: com A (20/10) e B (25/10), A aparece antes de B com os seis campos;
variações `+10,00%` "alta", `−1,00%` "queda", `0,00%` "estável"; rodapé R$ 740,00 / R$ 850,00 /
+R$ 110,00; atualização de cotação reconsulta `GET /v1/investments` e mostra o novo horário;
`quoteUnavailable` → aviso sem valores locais; vazio → mensagem + link para a Compra.

### Tests for User Story 6

- [X] T115 [P] [US6] Teste de componente em `web/tests/component/blocks/position-list.test.tsx`: ordem da API preservada (A antes de B); cada linha/cartão com data de compra, valor investido, BTC, cotação na compra, variação (`formatPercentString`) + badge de direção com texto e valor bruto atual; ≥ 768 px renderiza `table` com cabeçalhos e < 768 px renderiza lista de cartões, nunca as duas para o leitor de tela (`aria-hidden` coerente) e sem rolagem horizontal em 360 px; rodapé com os totais exatos; explicação do spread (FR-031) presente
- [X] T116 [P] [US6] Teste de componente em `web/tests/component/screens/positions-screen.test.tsx`: cenários 1–7 da US6 (inclui `refresh()` da cotação → nova chamada a `GET /v1/investments` e horário atualizado; `quoteUnavailable` → `BlockError` sem valores calculados; `emptyPositions` → `EmptyState` com link `/compra`); horário da posição = `quote.quotedAt` da resposta de `/v1/investments`; cotação `stale` após posição carregada → linhas e rodapé mantidos com o horário da posição e badge "desatualizada"
- [X] T117 [P] [US6] Teste E2E em `web/tests/e2e/stories/us6-positions.spec.ts`: cenários 1, 2, 3 e 5 em 1280 px (tabela) e 360 px (cartões)

### Implementation for User Story 6

- [X] T118 [P] [US6] Implementar `web/src/interface/components/blocks/position-list.tsx` (props `position: Position`; `directionFromPercentString` em `web/src/domain/wallet-summary.ts` — `-` → `down`, `0.00` → `flat`, demais → `up`; tabela RAC em `hidden md:block` e lista `<ul>` de cartões em `md:hidden`, cada um com `aria-hidden` oposto; rodapé `PositionTotals` com `summarize(position.investments)` sem percentual; texto "Cotação de compra às HH:mm" com `position.quote.quotedAt`)
- [X] T119 [US6] Implementar `web/src/interface/screens/positions/positions-screen.tsx`: `usePageTitle`, `QuotePanel mode="buy"` (botão "Atualizar agora" → `refresh` da cotação, que invalida a posição), `usePositions` → `LoadingState` / `EmptyState` (link `/compra`) / `BlockError blockName="posição"` / `PositionList`; `Alert role="status"` com a explicação do spread (FR-031); nenhum valor calculado localmente além das somas exatas do rodapé

**Checkpoint**: Posição independente e consistente com a cotação.

---

## Phase 9: User Story 7 - Venda (resgate) (Priority: P2)

**Goal**: cliente vê valor disponível para resgate e cotação de compra com horário, lê a regra
de liquidação em linguagem simples, informa valor, revisa prévia arredondada para cima, confirma
uma vez e vê o resultado oficial, inclusive o reinvestimento quando houver.

**Independent Test**: posição com brutos somando R$ 700,00 e cotação de compra R$ 350.000,00
(14:00) → "disponível R$ 700,00"; "100,00" → prévia 0,00028572 BTC; confirmar → resultado igual
à fixture com seção de reinvestimento quando `reinvestment` ≠ `null` e sem ela quando `null`;
`700,01` → mensagem de valor acima do disponível; posição vazia → formulário indisponível + link.

### Tests for User Story 7

- [X] T120 [P] [US7] Teste de componente em `web/tests/component/screens/sell-screen.test.tsx`: cenários 1–9 da US7 (disponível `R$ 700,00` = Σ `currentGrossValue` da posição, recalculado quando a posição é reconsultada após `refresh` da cotação; prévia `0,00028572 BTC` com aviso; explicação de FR-037 presente e sem indicar investimentos afetados; resultado com reinvestimento (`btcAmount`, `amountInvested`, `price`, `purchasedAt`) e sem seção quando `null`; `redemptionExceeds` → mensagem específica, dados inalterados; `emptyPositions` → mensagem + link `/compra` e campo/botão `disabled`; `quoteUnavailable` → prévia indisponível com tentar de novo; duplo clique → 1 `POST /v1/redemptions`; cabeçalho atualizado sem `GET /v1/balance`); `notice=verify-operation`; cotação `stale` → "disponível para resgate" mantido com horário da posição e marca "desatualizado", botão "Ver prévia" desabilitado
- [X] T121 [P] [US7] Teste E2E em `web/tests/e2e/stories/us7-sell.spec.ts`: cenários 1, 2, 4, 5, 6 e 7 da US7

### Implementation for User Story 7

- [X] T122 [P] [US7] Implementar `web/src/interface/queries/use-redemption.ts` (`useFinancialMutation({ mutationKey: ['redemption'], mutationFn: toMutationFn(ports.investment.redeem, { auth: true }), invalidate: [positions, statement, volumeDaily] })`) e `availableForRedemption(position)` em `web/src/domain/wallet-summary.ts` (Σ `currentGrossValue`, exato) com teste em `web/tests/unit/domain/wallet-summary.test.ts`
- [X] T123 [US7] Implementar `web/src/interface/screens/sell/sell-screen.tsx`: `usePageTitle`, `VerifyOperationNotice`, bloco "Disponível para resgate" (`usePositions` → `formatMoney(availableForRedemption)` com horário `position.quote.quotedAt`; erro → `BlockError`), `QuotePanel mode="buy"`, `Alert role="status"` com a explicação de FR-037, RHF + `amountSchema`, formulário `disabled` com `EmptyState` (link `/compra`) quando a posição está vazia, botão "Ver prévia" indisponível sem cotação `current`, `PreviewDialog kind="sell"`, confirmação → `useRedemption().mutate`; `success` → `OperationResult` com `amountRedeemed`, `btcSold`, `price`, `occurredAt`, `balance` e seção "Reinvestimento" (`btcAmount`, `amountInvested`, `price`, `purchasedAt`) somente quando `reinvestment !== null`; `refused` → `RedemptionExceedsAvailable`/`QuoteUnavailable` em `Alert`, `InvalidAmount` junto ao campo; `unknown` → orientação FR-052

**Checkpoint**: ciclo completo depósito → compra → venda com resultados oficiais.

---

## Phase 10: User Story 8 - Extrato (Priority: P2)

**Goal**: movimentações dos últimos 90 dias (padrão) da mais recente para a mais antiga, com
filtro opcional por data inicial/final na URL, período efetivamente consultado, validação de
formato no cliente e erro de intervalo da API junto ao filtro mantendo a lista anterior.

**Independent Test**: sem filtro → período `from`/`to` da fixture em dd/mm/aaaa e 7 linhas da
mais recente para a mais antiga com tipos em português, BTC/cotação só onde aplicável;
`?from=2026-09-30` → nova consulta com `from` e período exibido; `invalidDateRange` → mensagem
junto ao filtro e lista anterior visível; "31/02/2026" → erro de formato sem requisição; vazio →
mensagem + período.

### Tests for User Story 8

- [X] T124 [P] [US8] Teste unitário em `web/tests/unit/interface/forms/statement-filter-schema.test.ts`: `from`/`to` opcionais; `2026-02-31` e `2026-13-01` recusados com "Informe uma data válida (dd/mm/aaaa)"; não valida intervalo (`from > to` passa no cliente); saída `{ from?: CivilDate, to?: CivilDate }` sem chaves `undefined`
- [X] T125 [P] [US8] Teste de componente em `web/tests/component/blocks/statement-list.test.tsx`: tipos "Depósito", "Compra", "Resgate", "Reinvestimento"; data/hora `dd/mm/aaaa HH:mm` BRT; depósito mostra "—" com texto oculto "não se aplica" em BTC e cotação; ordem mais recente primeiro; tabela ≥ 768 px / cartões < 768 px com `aria-hidden` coerente e sem rolagem horizontal em 360 px
- [X] T126 [P] [US8] Teste de componente em `web/tests/component/screens/statement-screen.test.tsx`: cenários 1–8 da US8 (período da resposta, não o digitado; só `from` → requisição com `from` apenas; só `to` → idem; `invalidDateRange` → `Alert` junto ao filtro com a mensagem de contracts/api-client.md e lista anterior com seu período ainda visível (`keepPreviousData`); formato inválido → `FieldError` sem requisição; `emptyStatement` → `EmptyState` com o período; filtro aplicado atualiza `?from=&to=` na URL e recarregar a URL reaplica o filtro)
- [X] T127 [P] [US8] Teste E2E em `web/tests/e2e/stories/us8-statement.spec.ts`: cenários 1, 2, 4, 6 e 7 da US8, incluindo `DateField` por teclado e deep link `/extrato?from=2026-09-30`

### Implementation for User Story 8

- [X] T128 [P] [US8] Implementar `web/src/interface/forms/statement-filter-schema.ts` (`from`/`to` opcionais validados por `isValidCivilDate`, mensagens pt-BR; `toSearch(values)` omite chaves vazias)
- [X] T129 [P] [US8] Implementar `web/src/interface/components/blocks/statement-list.tsx` (props `entries: StatementEntry[]` já ordenadas; `typeLabel` por `StatementEntryType`; `formatDateTime`, `formatMoney`, `formatBtc`; "—" + `VisuallyHidden` "não se aplica" para `null`; tabela RAC `hidden md:block` e cartões `md:hidden` com `aria-hidden` opostos) e `web/src/interface/components/blocks/statement-filter.tsx` (RHF + `zodResolver(statementFilterSchema)`, dois `DateField` "Data inicial"/"Data final", botões "Aplicar filtro" e "Limpar", `Alert` de erro da API recebido por prop)
- [X] T130 [US8] Implementar `web/src/interface/screens/statement/statement-screen.tsx`: `usePageTitle`; `useSearch({ from: 'statementRoute' })` → `useStatement({ from, to })`; filtro navega com `navigate({ search: toSearch(values) })`; período exibido `formatCivilDate(data.from)` – `formatCivilDate(data.to)`; `isError && data` → `Alert` junto ao filtro com `messageFor(InvalidDateRange)` e lista do `data` anterior; erro sem dado → `BlockError blockName="extrato"`; vazio → `EmptyState` com o período; lista via `sortNewestFirst`

**Checkpoint**: Extrato navegável por URL e consistente com Dashboard (mesma query sem filtro).

---

## Phase 11: User Story 9 - Mercado: cotação, histórico e volume (Priority: P3)

**Goal**: cotação atual (compra e venda, horário, atualizar agora), gráfico das últimas 24 h
com pontos de 10 min, lacunas e alternativa em tabela, e volume do dia com a data; três blocos
independentes.

**Independent Test**: com 144 pontos, duas séries legíveis por mouse, toque e teclado; lacuna
de 40 min sem interpolação; "ver como tabela" com 140 linhas + lacuna sinalizada; vazio →
mensagem; volume com 8 casas e data; `quoteUnavailable` afeta só o bloco de cotação.

### Tests for User Story 9

- [X] T131 [P] [US9] Teste de componente em `web/tests/component/screens/market-screen.test.tsx`: cenários 1–7 da US9 (cotação com os dois preços e horário BRT + "Atualizar agora" que chama `GET /v1/quotes/current`; 144 pontos; lacuna de 40 min; tabela com 140 linhas e linha de lacuna; `emptyHistory` → mensagem; volume com 8 casas e data, `zeroVolume` → `0,00000000 BTC`; `quoteUnavailable` → só o bloco de cotação em aviso enquanto gráfico e volume carregam); o chunk do Recharts é carregado sob demanda (spy em `import()`/`Suspense` fallback visível antes); montar o Dashboard e em seguida o Mercado gera **nova** chamada a `GET /v1/quotes/history` e a `GET /v1/volume/daily` (reconsulta ao abrir a tela, mesmo com cache)
- [X] T132 [P] [US9] Teste E2E em `web/tests/e2e/stories/us9-market.spec.ts`: cenários 2, 3, 4 e 7 da US9 — navegação por teclado entre pontos do gráfico (`Tab` + setas atualizam o tooltip), leitura por mouse (hover) e toque (`page.touchscreen.tap` em viewport mobile), alternância para tabela e volta devolvendo o foco

### Implementation for User Story 9

- [X] T133 [US9] Implementar `web/src/interface/screens/market/market-screen.tsx`: `usePageTitle`, três `section` independentes — `QuotePanel mode="both"` (com "Atualizar agora"), `ChartOrTable` (reuso de US2; Recharts via `React.lazy` em chunk próprio) e `DailyVolume` — cada uma com seus próprios estados de carregamento, vazio e erro; botão "Atualizar" do gráfico e do volume chama o `refresh` do respectivo hook
- [X] T134 [US9] Revisar `web/src/interface/components/blocks/quote-chart.tsx` para leitura por toque e teclado: `accessibilityLayer`, `Tooltip trigger="hover"` com `activeIndex` controlado por setas, `role="img"` com `aria-label` descrevendo as séries e o período, `tabIndex={0}` no container; confirmar que a lacuna aparece nas duas séries (`connectNulls={false}`)

**Checkpoint**: todas as 9 telas implementadas e testadas de forma independente.

---

## Phase 12: Polish & Cross-Cutting Concerns

**Purpose**: acessibilidade automatizada nas 9 telas, desempenho SC-008, smoke real, CI,
documentação e validação final do quickstart.

- [X] T135 [P] Teste E2E de acessibilidade em `web/tests/e2e/a11y.spec.ts`: para cada uma das 9 telas (com sessão semeada nas protegidas e fixtures padrão) × viewports 360 px e 1280 px: `expectNoAxeViolations` (SC-007) e `expectNoHorizontalScroll` (SC-006); inclui os estados com diálogo de prévia aberto (Compra e Venda) e tabela do gráfico visível (Dashboard e Mercado)
- [X] T136 [P] Teste E2E de desempenho em `web/tests/e2e/perf.spec.ts` (tag `@perf`, SC-008): CDP `Network.emulateNetworkConditions` com `latency: 150`, `downloadThroughput: 1.6 Mbps`, `uploadThroughput: 750 kbps`, cache limpo; para Dashboard, Depósito, Compra e Venda, medir do `page.goto` até o cabeçalho com saldo **e** o primeiro bloco/formulário visíveis (`expect.toBeVisible`) e exigir ≤ 2000 ms contra o nginx do compose
  - Nota (2026-10-31): primeira medição ~2,5 s. Correções: `gzip_comp_level 6` em `web/nginx/default.conf` (−15 % de bytes) e `defaultPendingMinMs: 0` em `web/src/interface/router/router.ts` (o padrão de 500 ms do TanStack Router segurava o pending já com a tela pronta). Medição pelo relógio da página com verificação por frame (o polling do `waitFor`/`expect` distorcia em até 500 ms). Projeto Playwright `perf` próprio (depois do `e2e`, 1 worker). Resultado: Dashboard ~1950, Depósito ~1860, Compra ~1965, Venda ~1965 ms — **margem de só 30–50 ms**; o JS inicial (~220 kB gzip: react-dom, zod clássico, react-aria) é o gargalo.
- [X] T137 [P] Teste smoke em `web/tests/smoke/real-flow.spec.ts` (projeto `smoke`, `csp-fixture`, sem MSW): acessa só `http://localhost:8080`; cadastro com e-mail único por execução → Dashboard `R$ 0,00` → depósito `1.234,56` → compra `500,00` → Posição com 1 investimento → venda `100,00` → Extrato com 4 movimentações; lê a API do Mailpit (`http://localhost:8025/api/v1/messages`) e exige 3 e-mails para o endereço; valores exibidos iguais aos de `GET /v1/statement` lido via `page.request` com o token da sessão (apenas no teste); 0 violações de CSP
  - Nota (2026-10-31): após o gate T138, executado contra o compose completo: verde em 2 rodadas (4 movimentações = `GET /v1/statement`, 3 e-mails no Mailpit, 0 violações de CSP). Na primeira rodada, dois defeitos do próprio teste foram corrigidos: locator do card de resultado ambíguo com o aviso `role="status"` e ordem do extrato (API ASC × tela DESC).
- [X] T138 Gate do pré-requisito `trustProxy` (sem código nesta feature): antes de rodar `test:smoke` e de declarar a entrega no compose, executar a verificação de quickstart.md §4 (`grep TRUST_PROXY .env.example src/shared/infrastructure/config/env.ts`, variável definida no container `api`, chave `rate-limit:<IP real>` no Redis após duas requisições via `localhost:8080`); se a correção da 001 não estiver aplicada, registrar o bloqueio em `specs/002-frontend-web/tasks.md` (nota nesta tarefa) e **não** prosseguir com T137 nem alterar `RATE_LIMIT_*`
  - Gate atendido (2026-10-31) pela correção `.specify/bugs/trust-proxy` (bloqueio inicial: `TRUST_PROXY` ausente e `fastify()` sem `trustProxy`). `TRUST_PROXY=10.203.0.10` (IP fixo do `web` na rede `10.203.0.0/24`); chaves no Redis pelo IP real do cliente (`rate-limit:192.168.65.1`, `rate-limit:POST/v1/auth/login-192.168.65.1`), não pelo do nginx. `RATE_LIMIT_*` não alterado. Obs.: hops (`TRUST_PROXY=1`) não funcionam no Fastify 5.12.7.
- [X] T139 [P] Criar o pipeline em `.github/workflows/web.yml`: job em `ubuntu-latest` com Node 24 + pnpm 10, `pnpm --dir web install --frozen-lockfile`, `docker compose up -d --wait api` (com `.env` de CI), `pnpm --dir web contract:sync --check` (falha se a cópia divergir), `typecheck`, `lint`, `format:check`, `test:unit`, `test:component` (com `playwright install chromium`), `test:budget`, `test:e2e`; artefatos `playwright-report/` e `test-results/` em falha; `test:smoke` como job manual (`workflow_dispatch`) condicionado ao gate T138
- [X] T140 [P] Documentação: criar `web/README.md` (como rodar dev, testes por nível, build, compose, variáveis `VITE_*` opcionais, mapa das camadas e regra de imports) e adicionar ao `README.md` da raiz uma seção "Cliente web (`web/`)" apontando para `specs/002-frontend-web/quickstart.md` e para a porta 8080 do compose
- [ ] T141 [P] Criar `specs/002-frontend-web/checklists/a11y-manual.md` com a tabela de registro do checklist manual de quickstart.md §5 (data, SO, navegador, leitor de tela, tela, item, ok/falha) e executar ao menos uma rodada com VoiceOver (macOS/Safari) nas 9 telas, registrando os resultados
  - Nota (2026-10-31): `checklists/a11y-manual.md` criado com a tabela de registro. **Pendente**: a rodada com VoiceOver nas 9 telas exige execução manual por uma pessoa.
- [X] T142 Verificação de camadas e de segredos: provocar imports proibidos (`interface → infrastructure`, `domain → zod`, `fetch` em `interface/`) e confirmar que `pnpm --dir web lint` falha em cada um; `grep -rn "console\.\(log\|error\)" web/src` sem ocorrências que recebam `token`, `ApiError` ou `Response`; nenhum `VITE_*` além da base URL opcional em `web/vite.config.ts`
- [X] T143 Validar o quickstart: executar quickstart.md §1 (dev com proxy), §2 (`typecheck`, `lint`, `format:check` = 0 erros), §3 (todas as suítes verdes: `test:unit`, `test:component`, `test:budget`, `test:e2e`), §4 (tabela de verificações do compose: `no-store`, fallback 200 em `/extrato`, assets `immutable`, `/v1/balance` → 401 problem+json, porta 3000 fechada, cabeçalhos de segurança, `id -u ≠ 0`) e, após T138, `test:smoke`; corrigir qualquer divergência encontrada e registrar os resultados no final deste arquivo

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: sem dependências; T001 → T002 → demais em paralelo; T012 exige a API da 001 no ar.
- **Foundational (Phase 2)**: depende da Phase 1 e **bloqueia todas as histórias**. Ordem interna: domínio (T013–T023) → aplicação (T024–T025) → infraestrutura (T026–T035) → MSW e contrato (T036–T040, dependem de T012, T023, T027) → interface base (T041–T056, dependem de T024, T025, T033, T035, T048) → budget/E2E/nginx/compose (T057–T061, dependem de T052–T055).
- **User Stories (Phases 3–11)**: todas dependem da Phase 2. Ordem recomendada: US1 → US4 → US2 → US3 → US5 → US6 → US7 → US8 → US9.
- **Polish (Phase 12)**: depende das histórias desejadas; T138 é gate de T137 e da entrega no compose.

### User Story Dependencies

- **US1 (P1)**: só Foundational. Entrega o MVP de acesso.
- **US4 (P1)**: Foundational + header de US1 (T075). Fornece `useBalance`/`setBalance` usados por US3, US5, US7 e US2.
- **US2 (P1)**: Foundational + US4 (saldo no resumo). Fornece `useCurrentQuote`, `usePositions`, `useStatement`, `QuotePanel`, `ChartOrTable` reusados por US5–US9.
- **US3 (P1)**: Foundational + US4. Fornece `amountSchema`, `useFinancialMutation`, `OperationResult` reusados por US5 e US7.
- **US5 (P1)**: US2 (cotação, posição) + US3 (mutation, campo de valor). Fornece `preview.ts` e `PreviewDialog` reusados por US7.
- **US6 (P2)**: US2 (`usePositions`, `QuotePanel`).
- **US7 (P2)**: US5 (`PreviewDialog`, `estimateSell`) + US6 opcionalmente (apenas reuso visual).
- **US8 (P2)**: US2 (`useStatement`); independente das demais P2.
- **US9 (P3)**: US2 (`QuotePanel`, `ChartOrTable`, `DailyVolume`).

### Within Each User Story

- Testes escritos primeiro e **falhando** antes da implementação (Princípio IV).
- Domínio → hooks de query → blocos → tela → integração com rota/shell.
- A história termina com `test:unit`, `test:component` e o E2E da história verdes.

### Parallel Opportunities

- Phase 1: T003–T011 em paralelo após T002.
- Phase 2: todos os pares teste/implementação do domínio (T013–T023) em paralelo entre si; T026–T029 e T032–T035 em paralelo; T038, T039, T040 em paralelo após T036–T037; T041–T044, T047–T050 em paralelo; T057–T059 em paralelo.
- Dentro de cada história: todas as tarefas de teste marcadas [P] em paralelo; domínio/hook/bloco marcados [P] em paralelo.
- Após a Phase 2, US1 e US4 podem andar em paralelo (US4 só precisa do header de T054); após US2 e US3, US5/US6/US8 podem andar em paralelo; US7 e US9 depois.

---

## Parallel Example: Phase 2 (domínio)

```bash
# Testes de domínio juntos (arquivos distintos, sem dependência):
Task: "T013 result.test.ts + integer-math.test.ts"
Task: "T015 money.test.ts + bitcoin-amount.test.ts"
Task: "T017 format.test.ts"
Task: "T019 session-expiry.test.ts"
Task: "T021 amount-input.test.ts (fast-check)"

# Implementações correspondentes, cada uma após seu teste falhar:
Task: "T014 result.ts + integer-math.ts"
Task: "T016 money.ts + bitcoin-amount.ts"
Task: "T018 format.ts"
Task: "T020 session-expiry.ts"
Task: "T022 amount-input.ts"
```

## Parallel Example: User Story 2

```bash
# Testes de US2 juntos:
Task: "T082 wallet-summary.test.ts"
Task: "T083 statement-order.test.ts"
Task: "T084 quote-history-grid.test.ts"
Task: "T085 use-current-quote.test.tsx"
Task: "T086 wallet-summary.test.tsx"
Task: "T087 quote-chart.test.tsx"
Task: "T088 daily-volume.test.tsx + recent-entries.test.tsx"

# Depois, em paralelo:
Task: "T091 domínio (wallet-summary, statement-order, quote-history-grid)"
Task: "T092 hooks de query"
Task: "T093 quote-panel.tsx"
Task: "T095 quote-chart.tsx + quote-table.tsx + chart-or-table.tsx"
Task: "T096 daily-volume.tsx + recent-entries.tsx"
```

---

## Implementation Strategy

### MVP First (US1 + US4 + US2 + US3 + US5)

1. Phase 1 (Setup) e Phase 2 (Foundational) — base verificável por lint, unit, contrato das fixtures, budget e `@security`.
2. US1 → validar cadastro, login, sair e expiração de forma independente (`test:e2e --grep us1|@session`).
3. US4 → saldo no cabeçalho em todas as telas.
4. US2 → Dashboard com quatro blocos e cotação a cada 60 s.
5. US3 → primeiro depósito. 6. US5 → primeira compra. **PARAR e VALIDAR**: SC-001, SC-002, SC-003, SC-004 cobertos pelos testes das cinco histórias.

### Incremental Delivery

1. Setup + Foundational → fundação pronta (nenhuma tela de negócio ainda).
2. + US1 → acesso seguro (MVP de sessão).
3. + US4 + US2 → Dashboard utilizável.
4. + US3 + US5 → ciclo de entrada de dinheiro e compra.
5. + US6 + US7 → acompanhamento e resgate.
6. + US8 → transparência (extrato). 7. + US9 → apoio à decisão (mercado).
8. Polish → a11y automatizada nas 9 telas, SC-008, smoke real (após gate `trustProxy`), CI, docs.

### Parallel Team Strategy

Com duas ou três pessoas: todos na Phase 1 e 2 (dividindo domínio / infraestrutura / UI base);
depois A: US1 → US3 → US7, B: US4 → US2 → US5 → US9, C: US6 → US8 → Polish (a11y/perf/smoke).

---

## Notes

- [P] = arquivos diferentes e nenhuma dependência de tarefa incompleta; [USn] rastreia a história.
- **Nenhuma tarefa altera o backend da 001**; a correção do `trustProxy` é pré-requisito externo (T138).
- Valores financeiros nunca em `number` (`bigint` em centavos/satoshis); `Number()` só para posicionar pontos no gráfico (T091/T095).
- Resultado exibido após operação = resposta da API (`OperationResult` só recebe valores formatados da resposta).
- Mensagens de erro nunca contêm `type`, `status`, `requestId`, URL ou token (T042/T051).
- `only-throw-error` desligada apenas em `web/src/interface/queries/result-bridge.ts` (T005/T046).
- As fixtures do MSW são validadas contra `web/tests/contract/openapi-001.json` (T038); CI falha se a cópia divergir (T139).
- Commit após cada tarefa ou grupo lógico; parar em qualquer checkpoint para validar a história de forma independente.

---

## Validação final (T143) — 2026-10-31

| Seção do quickstart | Resultado |
|---------------------|-----------|
| §1 dev com proxy | ok (2026-10-31, 2ª rodada): `/login` 200; `/` sem sessão → `/login?redirect=%2F`; `/v1/balance` via proxy → 401 problem+json; cadastro → Dashboard com `R$ 0,00` (API via `docker-compose.dev.yml`) |
| §2 `typecheck`, `lint`, `format:check` | 0 erros (README do `web/` reformatado pelo Prettier) |
| §3 `test:unit` | 27 arquivos, 537 testes verdes |
| §3 `test:component` | 24 arquivos, 201 testes verdes em 6 rodadas seguidas, após corrigir 2 testes instáveis sob carga: `balance-indicator.test.tsx` (refetch automático do Dashboard corria com o "tentar de novo"; agora usa `/deposito` e espera a tela) e `session-expiry.test.tsx` (com `shouldAdvanceTime`, o render consumia parte dos 10 s; agora mede o restante pelo `expiresAt` real; falha reproduzida com 1,5 s de atraso injetado) |
| §3 `test:budget` | 3/3 verdes |
| §3 `test:e2e` (`e2e` + `perf`) | 79/79 verdes. T135 achou `link-in-text-block` em Login/Cadastro → links em texto corrido sublinhados |
| §4 `no-store` no `index.html` | ok |
| §4 fallback `/extrato` | 200 |
| §4 assets | `public, immutable`, `max-age=31536000` |
| §4 `/v1/balance` | 401 `application/problem+json` (`unauthenticated`) |
| §4 porta 3000 | fechada |
| §4 cabeçalhos de segurança | CSP com `script-src 'self'` e `frame-ancestors 'none'`, `nosniff`, `no-referrer` |
| §4 `id -u` no `web` | 101 (≠ 0) |
| §4 gate `trustProxy` (T138) | ok após a correção `.specify/bugs/trust-proxy` |
| `test:smoke` | verde (2 rodadas), após o gate T138 |
| quickstart §4 (texto) | corrigido: `TRUST_PROXY` só IP/CIDR, verificação via `POST /v1/auth/login` e formato real da chave (`rate-limit:POST/v1/auth/login-<IP>`) |
| §3 `test:e2e` na rede nova `10.203.0.0/24` | 79/79 (`e2e` + `perf`) com o `web` em `10.203.0.10`, após reiniciar o Docker Desktop (havia travado ao recriar o `web`) |
| §4 + smoke, verificação final no compose completo | `no-store`, fallback 200, `/v1/balance` 401 problem+json, porta 3000 fechada, CSP, `id -u` = 101, `TRUST_PROXY=10.203.0.10`; `test:smoke` verde; chaves `rate-limit:192.168.65.1`, `…/v1/accounts-192.168.65.1`, `…/v1/auth/login-192.168.65.1` |

