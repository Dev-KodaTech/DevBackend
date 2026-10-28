---

description: "Lista de tarefas para implementar a API de Investimento em Bitcoins"
---

# Tasks: API de Investimento em Bitcoins

**Input**: Documentos de design em `/specs/001-bitcoin-investment-api/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/http-api.md, contracts/jobs.md, quickstart.md

**Tests**: **OBRIGATÓRIOS**. A Constitution (Princípio IV) e o Plan exigem TDD (Red → Green → Refactor).
Em cada fase, as tarefas de teste vêm antes da implementação e MUST falhar antes de o código
de produção ser escrito. Unitários usam fakes das portas (`tests/support/fakes/`). Testes de
integração/contrato usam Testcontainers (PostgreSQL 17 + Redis 7) via `fastify.inject`.

**Organization**: as tarefas estão agrupadas por user story, para que cada story possa ser
implementada e testada de forma independente.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: pode rodar em paralelo (arquivos diferentes, sem dependência de tarefa incompleta)
- **[Story]**: user story da tarefa (US1…US10)
- Toda descrição traz o caminho exato do arquivo

## Path Conventions

- Projeto único: `src/`, `prisma/` e `tests/` na raiz do repositório (ver plan.md › Project Structure)
- Módulos em `src/modules/<module>/{domain,application,infrastructure,interface/http}/`
- Testes unitários em `tests/unit/` espelham `src/`; integração em `tests/integration/<module>/`
- Imports permitidos: `interface → application → domain`; `infrastructure → application/domain`;
  `main → todos`. O domínio não importa bibliotecas.

## Convenções valendo para todas as tarefas

- Dinheiro em `bigint` de centavos (`Money`), BTC em `bigint` de satoshis (`BitcoinAmount`), preço
  em `bigint` de centavos por 1 BTC (`BtcPrice`). **Nenhum `number` de ponto flutuante** para
  valores financeiros. A API nunca serializa `bigint`: presenters convertem para string.
- Casos de uso retornam `Result<T, E>`; adapters capturam exceções e devolvem `Result`; nenhuma
  exceção cruza camadas (Princípio III).
- Erros seguem o catálogo de data-model.md › Catálogo de erros e contracts/http-api.md › Erros.
- E-mails são enfileirados **depois do commit** e apenas em caso de sucesso; falha ao enfileirar
  é logada e não muda a resposta (FR-039, FR-040).

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: inicialização do projeto e ferramentas

- [X] T001 Criar a árvore de diretórios do plan.md na raiz do repositório: `src/shared/{domain,application,infrastructure/{config,logger,prisma,redis,clock,id},interface/http/schemas}`, `src/modules/{accounts,wallet,investments,quotes,statement,notifications}/{domain,application,infrastructure,interface/http}`, `src/main/`, `prisma/`, `scripts/`, `tests/{unit,integration,support/fakes}` (com `.gitkeep` nas pastas vazias)
- [X] T002 Inicializar `package.json` com pnpm (`"type": "module"`, `"engines": { "node": ">=24" }`) e instalar as dependências de runtime `fastify@5`, `fastify-type-provider-zod`, `zod@4`, `@fastify/jwt`, `@fastify/helmet`, `@fastify/cors`, `@fastify/rate-limit`, `@fastify/swagger`, `@fastify/swagger-ui`, `@prisma/client`, `ioredis`, `bullmq`, `pino`, `argon2`, `nodemailer`, `@date-fns/tz`, `date-fns`, `uuid` e as de desenvolvimento `typescript@5`, `tsx`, `prisma`, `vitest`, `@testcontainers/postgresql`, `@testcontainers/redis`, `fast-check`, `eslint`, `typescript-eslint`, `eslint-plugin-check-file`, `eslint-config-prettier`, `prettier`, `@types/node`, `@types/nodemailer`, `autocannon`; scripts `build` (`tsc -p tsconfig.build.json`), `dev:api` (`tsx watch src/main/api.ts`), `dev:worker` (`tsx watch src/main/worker.ts`), `start:api` (`node dist/main/api.js`), `start:worker` (`node dist/main/worker.js`), `lint` (`eslint .`), `format` / `format:check` (`prettier --write .` / `prettier --check .`), `typecheck` (`tsc --noEmit`), `test:unit` (`vitest run --project unit`), `test:integration` (`vitest run --project integration`), `test` (`vitest run`), `prisma:generate`, `prisma:migrate:deploy` e `load-test` (`tsx scripts/load-test.ts`)
- [X] T003 [P] Criar `tsconfig.json` (ESM `module`/`moduleResolution: NodeNext`, `target: ES2024`, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `include: ["src", "tests", "scripts", "*.ts"]`) e `tsconfig.build.json` (estende o anterior, `rootDir: src`, `outDir: dist`, apenas `src`)
- [X] T004 [P] Criar `eslint.config.js` (flat config, `typescript-eslint` type-checked + `eslint-config-prettier`) com `@typescript-eslint/naming-convention` (classes/interfaces/tipos/enums `PascalCase`; funções/métodos `camelCase`; variáveis booleanas com prefixo `is|has|should|can|was`), `eslint-plugin-check-file` com nomes de arquivo e pastas em `KEBAB_CASE`, e `no-restricted-imports` por camada: `src/**/domain/**` não importa `fastify`, `zod`, `@prisma/*`, `ioredis`, `bullmq`, `argon2`, `nodemailer`, `@date-fns/*`, `date-fns`, `uuid`, `pino` nem nenhum caminho `application|infrastructure|interface`; `src/**/application/**` não importa `infrastructure|interface` nem essas bibliotecas; `src/**/interface/**` não importa `infrastructure`
- [X] T005 [P] Criar `.prettierrc.json` (`singleQuote: true`, `semi: true`, `printWidth: 100`) e `.prettierignore` (`dist`, `coverage`, `pnpm-lock.yaml`, `prisma/migrations`)
- [X] T006 [P] Criar `vitest.config.ts` com dois projetos: `unit` (`include: ['tests/unit/**/*.test.ts']`, sem I/O) e `integration` (`include: ['tests/integration/**/*.test.ts']`, `globalSetup: 'tests/support/global-setup.ts'`, `setupFiles: ['tests/support/integration-setup.ts']`, `fileParallelism: false`, `testTimeout: 30000`, `hookTimeout: 120000`)
- [X] T007 [P] Criar `.env.example` com `NODE_ENV`, `HOST=0.0.0.0`, `PORT=3000`, `LOG_LEVEL=info`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` (comentário: ≥ 32 caracteres, `openssl rand -base64 48`), `JWT_EXPIRES_IN_SECONDS=3600`, `CORS_ORIGINS=` (vazio = bloqueado), `RATE_LIMIT_GLOBAL_PER_MINUTE=120`, `RATE_LIMIT_AUTH_PER_MINUTE=10`, `QUOTE_SOURCE_URL=https://www.mercadobitcoin.net/api/BTC/ticker/`, `EMAIL_PROVIDER=smtp`, `EMAIL_FROM`, `SMTP_HOST=mailpit`, `SMTP_PORT=1025`, `BREVO_API_KEY=`
- [X] T008 [P] Atualizar `.gitignore` com `node_modules/`, `dist/`, `coverage/`, `.env`, `.DS_Store`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: domínio compartilhado, portas, persistência, mapeador de erros, composição da API e
infraestrutura de testes. Toda user story depende desta fase.

**⚠️ CRITICAL**: nenhuma user story pode começar antes desta fase terminar

### Testes do domínio compartilhado (escrever primeiro, devem falhar) ⚠️

- [X] T009 [P] Teste unitário de `ok`/`err` e narrowing por `isOk` em `tests/unit/shared/domain/result.test.ts`
- [X] T010 [P] Teste unitário de `divideFloor(a, b)` e `divideCeil(a, b)` para `bigint` positivos (`7n/2n` → `3n`/`4n`; divisão exata não arredonda) em `tests/unit/shared/domain/integer-math.test.ts`
- [X] T011 [P] Teste unitário de `Money` em `tests/unit/shared/domain/money.test.ts`: `fromDecimalString("100.50")` → `10050n`, `"1"` → `100n`, `"1.5"` → `150n`, `"0.01"` → `1n`; rejeita com `InvalidAmount` `"0"`, `"0.00"`, `"-1"`, `"1e3"`, `"10.005"`, `"1,00"`, `" 1"`, `"01.00"`, `"abc"` e 16 dígitos inteiros; invariante `cents ≥ 0`; `add`; `subtract` que resultaria negativo → `err`; `isGreaterThan`; `toDecimalString` sempre com 2 casas (`10050n` → `"100.50"`, `5n` → `"0.05"`)
- [X] T012 [P] Teste unitário de `BitcoinAmount` em `tests/unit/shared/domain/bitcoin-amount.test.ts`: invariante `sats ≥ 0`; `fromSats`, `add`, `subtract`, `min`, `isZero`; `toDecimalString` com 8 casas (`100000n` → `"0.00100000"`, `150000000n` → `"1.50000000"`)
- [X] T013 [P] Teste unitário de `BtcPrice` e `Quote` em `tests/unit/shared/domain/quote.test.ts`: `BtcPrice` exige `centsPerBtc > 0` e formata com 2 casas (`43286800n` → `"432868.00"`); `Quote` rejeita `buyPrice > sellPrice`; `isFresh(now, 60s)` é verdadeiro com idade de exatamente 60 s e falso com 60,001 s (idade medida por `fetchedAt`)
- [X] T014 [P] Teste unitário de `CivilDate` em `tests/unit/shared/domain/civil-date.test.ts`: `parse("2026-10-27")` ok; rejeita `"2026-13-01"`, `"2026-02-30"`, `"27/10/2026"`; `addDays(-89)`; `daysBetweenInclusive` (mesmo dia = 1; ano bissexto 2028); `compare`; `toString()` → `YYYY-MM-DD`

### Implementação do domínio compartilhado

- [X] T015 [P] Implementar `Result<T, E>` (`{ isOk: true, value } | { isOk: false, error }`), `ok()` e `err()` em `src/shared/domain/result.ts`
- [X] T016 [P] Implementar a união discriminada de erros de domínio `InvalidAmount`, `InsufficientBalance`, `RedemptionExceedsAvailable`, `InvalidDateRange` (objetos `{ kind: '...' }` com construtores) e o tipo `DomainError` em `src/shared/domain/domain-error.ts`
- [X] T017 [P] Implementar `divideFloor` e `divideCeil` para `bigint` positivos em `src/shared/domain/integer-math.ts`
- [X] T018 [P] Implementar `Money` (`cents: bigint`, invariante `cents ≥ 0`; `fromDecimalString` por parsing de string com `split('.')`, pad à direita e `BigInt`, sem float, aceitando apenas `^(0|[1-9]\d{0,14})(\.\d{1,2})?$` diferente de zero; `fromCents`, `add`, `subtract` → `Result`, `isGreaterThan`, `toDecimalString`) em `src/shared/domain/money.ts` (depende de T015–T017)
- [X] T019 [P] Implementar `BitcoinAmount` (`sats: bigint`, invariante `sats ≥ 0`; `fromSats`, `add`, `subtract`, `min`, `isZero`, `toDecimalString` com 8 casas) e a constante `SATS_PER_BTC = 100_000_000n` em `src/shared/domain/bitcoin-amount.ts` (depende de T015–T017)
- [X] T020 [P] Implementar `BtcPrice` (`centsPerBtc: bigint`, `> 0`) e `Quote` (`buyPrice`, `sellPrice: BtcPrice`, `quotedAt`, `fetchedAt`; invariante `buyPrice ≤ sellPrice`; `isFresh(now, maxAgeMs)`) em `src/shared/domain/quote.ts`
- [X] T021 [P] Implementar `CivilDate` (data civil `YYYY-MM-DD` com aritmética via `Date.UTC`, sem bibliotecas: `parse` → `Result`, `addDays`, `daysBetweenInclusive`, `compare`, `toString`) em `src/shared/domain/civil-date.ts`
- [X] T022 [P] Definir a entidade `LedgerEntry` (insert-only) em `src/shared/domain/ledger-entry.ts`: `id`, `accountId`, `operationId` ("agrupa as entradas de uma mesma operação (resgate + reinvestimento) e serve de `jobId` do e-mail"), `type: 'DEPOSIT' | 'PURCHASE' | 'REDEMPTION' | 'REINVESTMENT'`, `amount: Money` ("`> 0` (≥ 0 em `REINVESTMENT`)"), `sats: BitcoinAmount | null` ("obrigatório em `PURCHASE`, `REDEMPTION`, `REINVESTMENT`; nulo em `DEPOSIT`"), `price: BtcPrice | null` ("nulo em `DEPOSIT`"), `investmentId: string | null` ("`PURCHASE`/`REINVESTMENT`: investimento criado"), `occurredAt: Date`; construtores por tipo que garantem essas regras

### Portas da aplicação

- [X] T023 [P] Definir `AppError` = `DomainError | ValidationFailed { errors: { field, message }[] } | EmailAlreadyRegistered | InvalidCredentials | Unauthenticated | NotFound | QuoteUnavailable | RateLimited | PersistenceFailure | Unexpected` com construtores em `src/shared/application/app-error.ts`
- [X] T024 [P] Definir a porta `Clock` com `now(): Date`, `today(): CivilDate` (data corrente em `America/Sao_Paulo`) e `startOfDay(date: CivilDate): Date` (instante UTC do início do dia civil em `America/Sao_Paulo`) em `src/shared/application/clock.ts`
- [X] T025 [P] Definir a porta `IdGenerator` (`next(): string`, UUID v7) em `src/shared/application/id-generator.ts`
- [X] T026 [P] Definir a porta `FinancialUnitOfWork` em `src/shared/application/financial-unit-of-work.ts`: `runForAccount<T, E>(accountId, work: (tx: FinancialTransaction) => Promise<Result<T, E>>): Promise<Result<T, E | Unauthenticated | PersistenceFailure>>`, que trava a linha da conta, faz commit quando `work` devolve `ok` e rollback quando devolve `err`; `FinancialTransaction` expõe `account: { id, name, email, balance: Money }` (lido após o lock), `setBalance(balance: Money)` e `appendLedgerEntry(entry: LedgerEntry)` (conta inexistente → `Unauthenticated`)
- [X] T027 [P] Definir a porta `NotificationQueue` em `src/modules/notifications/application/notification-queue.ts` com `enqueue(job): Promise<Result<void, Unexpected>>` e a união `NotificationJob` dos payloads de contracts/jobs.md (todos os valores como string decimal, nunca `number`): `deposit-confirmation { operationId, accountId, email, name, amount, occurredAt, requestId }`, `purchase-confirmation { operationId, accountId, email, name, amountInvested, btcAmount, price, occurredAt, requestId }`, `redemption-confirmation { operationId, accountId, email, name, amountRedeemed, btcSold, occurredAt, requestId }`

### Fakes de teste compartilhados

- [X] T028 [P] Criar `FakeClock` (instante fixo e ajustável; `today`/`startOfDay` calculados em `America/Sao_Paulo` com offset explícito por teste) em `tests/support/fakes/fake-clock.ts`
- [X] T029 [P] Criar `SequentialIdGenerator` (UUIDs determinísticos e ordenáveis) em `tests/support/fakes/sequential-id-generator.ts`
- [X] T030 [P] Criar `SpyNotificationQueue` (registra jobs; pode ser configurado para falhar) em `tests/support/fakes/spy-notification-queue.ts`
- [X] T031 [P] Criar `InMemoryFinancialUnitOfWork` (contas e ledger em memória; descarta as alterações quando `work` devolve `err`; serializa chamadas por conta) em `tests/support/fakes/in-memory-financial-unit-of-work.ts`

### Infraestrutura compartilhada (testes primeiro)

- [X] T032 [P] Teste unitário da leitura de ambiente em `tests/unit/shared/infrastructure/config/env.test.ts`: `JWT_SECRET` com menos de 32 caracteres → erro; `EMAIL_PROVIDER` fora de `brevo|smtp` → erro; `EMAIL_PROVIDER=brevo` sem `BREVO_API_KEY` → erro; valores padrão (`PORT=3000`, `JWT_EXPIRES_IN_SECONDS=3600`, `LOG_LEVEL=info`, `RATE_LIMIT_GLOBAL_PER_MINUTE=120`, `RATE_LIMIT_AUTH_PER_MINUTE=10`)
- [X] T033 [P] Teste unitário do logger em `tests/unit/shared/infrastructure/logger/logger.test.ts`: `req.headers.authorization`, `*.password`, `*.token`, `*.accessToken` e `*.passwordHash` aparecem como `[Redacted]` na saída
- [X] T034 [P] Teste unitário do relógio de sistema em `tests/unit/shared/infrastructure/clock/system-clock.test.ts`: `2026-10-28T02:30:00Z` → `today()` = `2026-10-27`; `startOfDay(2026-10-27)` → `2026-10-27T03:00:00.000Z`
- [X] T035 [P] Implementar `loadEnv(source): Result<Env, ...>` com schema Zod para todas as variáveis de `.env.example` em `src/shared/infrastructure/config/env.ts`
- [X] T036 [P] Implementar `createLogger(level)` com pino e `redact` em `req.headers.authorization`, `*.password`, `*.token`, `*.accessToken`, `*.passwordHash` em `src/shared/infrastructure/logger/logger.ts`
- [X] T037 [P] Implementar `SystemClock` (porta `Clock`) com `TZDate` de `@date-fns/tz` em `America/Sao_Paulo` em `src/shared/infrastructure/clock/system-clock.ts`
- [X] T038 [P] Implementar `UuidV7IdGenerator` (porta `IdGenerator`, `v7()` do pacote `uuid`) em `src/shared/infrastructure/id/uuid-v7-id-generator.ts`
- [X] T039 Criar `prisma/schema.prisma` (provider `postgresql`, modelos `PascalCase` com `@@map`/`@map` para `snake_case`, IDs `@db.Uuid` sem default, timestamps `@db.Timestamptz`) com: `Account` → `accounts` (`id`; `name` "1–120 caracteres, `trim`"; `email` "lowercase + `trim`; **UNIQUE** (FR-002)" com `@unique`; `passwordHash` "argon2id; nunca retornado nem logado (FR-004)"; `balanceCents BigInt` "default `0`"; `createdAt`, `updatedAt`); enums `InvestmentStatus { ACTIVE CLOSED }`, `InvestmentOrigin { PURCHASE REINVESTMENT }`, `LedgerEntryType { DEPOSIT PURCHASE REDEMPTION REINVESTMENT }`; `Investment` → `investments` (`id`, `accountId` FK, `fifoSequence BigInt`, `purchasedAt`, `investedCents BigInt`, `purchasePriceCents BigInt`, `sats BigInt`, `status`, `origin`, `sourceInvestmentId` FK opcional para `investments.id`, `closedAt?`, `createdAt`; `@@index([accountId, status])`); `LedgerEntry` → `ledger_entries` (`id`, `accountId` FK, `operationId @db.Uuid`, `type`, `amountCents BigInt`, `sats BigInt?`, `priceCents BigInt?`, `investmentId @db.Uuid?`, `occurredAt`; `@@index([accountId, occurredAt])`, `@@index([type, occurredAt])`); `QuoteSnapshot` → `quote_snapshots` (`id`, `slotAt @unique`, `buyPriceCents BigInt`, `sellPriceCents BigInt`, `quotedAt`, `createdAt`)
- [X] T040 Gerar a migration inicial com `prisma migrate dev --create-only --name init` e acrescentar SQL manual em `prisma/migrations/<timestamp>_init/migration.sql`: `CREATE SEQUENCE investment_fifo_seq`; `CHECK (balance_cents >= 0)` em `accounts`; em `investments`: `CHECK (sats > 0)`, `CHECK (invested_cents >= 0)`, `CHECK (invested_cents > 0 OR origin = 'REINVESTMENT')`, `CHECK (purchase_price_cents > 0)`, `CHECK ((origin = 'REINVESTMENT') = (source_investment_id IS NOT NULL))` ("obrigatório se `origin = REINVESTMENT`"), `CHECK ((status = 'CLOSED') = (closed_at IS NOT NULL))` e o índice único parcial `CREATE UNIQUE INDEX investments_active_fifo_uq ON investments (account_id, fifo_sequence) WHERE status = 'ACTIVE'`; em `ledger_entries`: `CHECK (amount_cents > 0 OR (type = 'REINVESTMENT' AND amount_cents >= 0))`, `CHECK ((type = 'DEPOSIT') = (sats IS NULL))`, `CHECK (sats IS NULL OR sats > 0)`, `CHECK ((type = 'DEPOSIT') = (price_cents IS NULL))`; em `quote_snapshots`: `CHECK (buy_price_cents > 0)`, `CHECK (sell_price_cents >= buy_price_cents)`, `CHECK (extract(epoch FROM slot_at)::bigint % 600 = 0)` ("múltiplo exato de 10 min") (depende de T039)
- [X] T041 [P] Implementar `createPrismaClient(databaseUrl)` e `closePrisma` em `src/shared/infrastructure/prisma/prisma-client.ts`
- [X] T042 [P] Implementar `mapPrismaError(error)` (`P2002` → `{ kind: 'UniqueViolation', target }` para o adapter decidir; demais → `PersistenceFailure`, sem expor mensagem da lib) em `src/shared/infrastructure/prisma/map-prisma-error.ts`
- [X] T043 [P] Implementar `createRedisConnection(url)` (ioredis com `maxRetriesPerRequest: null`, exigido pelo BullMQ) em `src/shared/infrastructure/redis/redis-connection.ts`
- [X] T044 [P] Implementar `BullMqNotificationQueue` (porta `NotificationQueue`, fila `notifications`) com `jobId = "<name>-<operationId>"` (o BullMQ rejeita `:` em ids customizados), `attempts: 8`, `backoff: { type: 'exponential', delay: 30000 }`, `removeOnComplete: 1000`, `removeOnFail: false`; exceções viram `err(Unexpected)` em `src/modules/notifications/infrastructure/bullmq-notification-queue.ts`

### Interface HTTP compartilhada (testes primeiro)

- [X] T045 [P] Teste unitário do mapeador em `tests/unit/shared/interface/http/problem-details.test.ts`: cada `kind` do catálogo gera o `type` (`https://bitcoin-invest.example/problems/<sufixo>`), `title` e `status` de contracts/http-api.md › Erros; `Unauthenticated` define `WWW-Authenticate: Bearer`; `QuoteUnavailable` define `Retry-After: 10`; `ValidationFailed` inclui `errors[]`; erro Zod no campo `amount` → `invalid-amount`, nos campos `from`/`to` → `invalid-date-range`, nos demais → `validation-failed`; erro do Fastify com status 4xx (`FST_ERR_CTP_INVALID_JSON` → 400, `415`, `413`) mantém o status e sai em problem+json (400 → `validation-failed`; 413/415 com `type: "about:blank"` e `title` igual à frase HTTP do status (ex.: "Unsupported Media Type"), além de `status`, `instance` e `requestId`); `NotFound` → `404 not-found`; erro inesperado → `500 internal-error` sem stack trace, SQL ou mensagem de biblioteca; o corpo sempre traz `instance` e `requestId`
- [X] T046 [P] Teste unitário dos schemas em `tests/unit/shared/interface/http/schemas.test.ts`: `moneyString` aceita `"100.00"`, `"0.01"`, `"1"` e rejeita `"0"`, `"0.00"`, `"-5"`, `"10.005"`, `"1e3"`, `"01.00"`, `100` (number); `dateParam` aceita `"2026-10-27"` e rejeita `"2026-13-01"` e `"27/10/2026"`
- [X] T047 Implementar `problem-details.ts` em `src/shared/interface/http/problem-details.ts`: `switch` exaustivo `kind → { status, type, title, headers }` com checagem `never`; `sendProblem(reply, request, error)` com `content-type: application/problem+json`; `registerErrorHandler(app)` (`setErrorHandler` do Fastify que converte erros de validação Zod pelas regras de campo de T045, erro de rate limit → `RateLimited` com `Retry-After`, erros com `statusCode` entre 400 e 499 → problem com o mesmo status (400 → `validation-failed`; demais com `type: "about:blank"` e `title` igual à frase HTTP do status (ex.: "Unsupported Media Type")), e o resto → `Unexpected` logado em `error`) e `setNotFoundHandler` que responde `NotFound`
- [X] T048 [P] Implementar `moneyString` (Zod: `^(0|[1-9]\d{0,14})(\.\d{1,2})?$` e diferente de zero) em `src/shared/interface/http/schemas/money-string.ts`
- [X] T049 [P] Implementar `btcString` (Zod para resposta: `^\d+\.\d{8}$`) e `priceString` (`^\d+\.\d{2}$`) em `src/shared/interface/http/schemas/btc-string.ts`
- [X] T050 [P] Implementar `dateParam` (Zod `z.iso.date()`, opcional) em `src/shared/interface/http/schemas/date-param.ts`
- [X] T051 [P] Implementar `registerHealthRoutes(app, checks: { database(): Promise<boolean>; redis(): Promise<boolean> })` com `GET /health` → `200 { status: 'ok' }` ou `503 { status: 'degraded', checks: { database, redis } }`, sem autenticação e com `config: { rateLimit: false }` em `src/shared/interface/http/health-routes.ts`

### Composição da API e suporte de integração

- [X] T052 Criar o `globalSetup` de integração em `tests/support/global-setup.ts`: sobe `@testcontainers/postgresql` (`postgres:17`) e `@testcontainers/redis` (`redis:7`), roda `prisma migrate deploy` com o `DATABASE_URL` do container e publica as URLs via `project.provide`; derruba os containers no teardown
- [X] T053 Criar `createTestApp(overrides?)` em `tests/support/test-app.ts`: monta a app por `buildApp` com Prisma/Redis reais dos containers, `SpyNotificationQueue`, `SequentialIdGenerator`, `JWT_SECRET` de teste e `Clock` substituível (`FakeClock` ou `SystemClock`) e `rateLimit?: { global, auth }` (padrão `10000` nos testes); devolve a app **antes** de `ready()` (para testes registrarem rotas auxiliares), o spy e helpers `resetState()` (`TRUNCATE ledger_entries, investments, accounts, quote_snapshots CASCADE` + `FLUSHDB`) e `close()`
- [X] T054 Extrair `resetState` para `tests/support/reset-state.ts` e criar `tests/support/integration-setup.ts` (referenciado por `setupFiles` em T006) com `beforeEach(resetState)`, isolando dados e chaves de rate limit entre testes
- [X] T055 [P] Criar fixtures de banco `insertInvestment(...)`, `insertLedgerEntry(...)` e `insertQuoteSnapshot(...)` (inserção direta via Prisma, com status, datas, `fifo_sequence` e `slot_at` explícitos) em `tests/support/db-fixtures.ts`
- [X] T056 [P] Teste de integração em `tests/integration/health/health.test.ts`: `GET /health` → `200 {"status":"ok"}`; `x-request-id` enviado é devolvido no header da resposta; sem `x-request-id` a resposta traz um UUID gerado; `/docs/json` responde OpenAPI 3.1
- [X] T057 [P] Teste de integração em `tests/integration/shared/prisma-financial-unit-of-work.test.ts`: `runForAccount` com `work` que devolve `err` não persiste saldo nem ledger; duas execuções concorrentes na mesma conta são serializadas (a segunda lê o saldo já atualizado pela primeira); conta inexistente → `Unauthenticated`; gravar saldo negativo direto no banco é bloqueado pelo `CHECK (balance_cents >= 0)` e vira `PersistenceFailure`
- [X] T058 Implementar `PrismaFinancialUnitOfWork` em `src/shared/infrastructure/prisma/prisma-financial-unit-of-work.ts`: `$transaction` interativo; primeiro comando `$queryRaw\`SELECT id, name, email, balance_cents FROM accounts WHERE id = ${accountId}::uuid FOR UPDATE\``; `setBalance` e `appendLedgerEntry` dentro da mesma transação; `err` devolvido por `work` faz rollback (lançando uma sentinela interna capturada no próprio adapter); exceções Prisma → `mapPrismaError` (depende de T040–T042)
- [X] T059 Implementar `buildApp(deps: ApiDependencies)` em `src/main/build-app.ts`: Fastify com `genReqId` (usa `x-request-id` se for um UUID válido, senão gera um) e header `x-request-id` na resposta, logger de T036, `validatorCompiler`/`serializerCompiler` do `fastify-type-provider-zod`, `@fastify/helmet`, `@fastify/cors` (origens de `CORS_ORIGINS`), `@fastify/rate-limit` com store Redis (global `rateLimit.global` req/min por IP), `@fastify/swagger` com `jsonSchemaTransform` + `@fastify/swagger-ui` em `/docs`, `registerErrorHandler` e `registerHealthRoutes`; `ApiDependencies` recebe `env`, `rateLimit: { global, auth }`, `prisma`, `redis`, `clock`, `idGenerator`, `notificationQueue` (e, nas stories, os demais adapters)
- [X] T060 Implementar o composition root em `src/main/api.ts`: `loadEnv` (erro → log + `process.exit(1)`), cria Prisma, Redis, `SystemClock`, `UuidV7IdGenerator`, `BullMqNotificationQueue`, chama `buildApp` (com `rateLimit` vindo de `RATE_LIMIT_GLOBAL_PER_MINUTE`/`RATE_LIMIT_AUTH_PER_MINUTE`) e `listen({ host, port })`; `SIGTERM`/`SIGINT` → `app.close()` (drena requisições), fecha a fila, o Prisma e o Redis

**Checkpoint**: `pnpm typecheck`, `pnpm lint`, `pnpm test:unit` e `pnpm test:integration` (health + unit of work) passam. As user stories podem começar.

---

## Phase 3: User Story 1 - Cadastro e login (Priority: P1) 🎯 MVP

**Goal**: criar conta (nome, e-mail, senha), fazer login e receber um JWT exigido nas rotas protegidas.

**Independent Test**: cadastrar, fazer login, acessar uma rota protegida com o token (rota auxiliar
registrada só no teste) e verificar `401` sem token, com token malformado, adulterado, expirado ou
de conta inexistente.

### Testes da User Story 1 (escrever primeiro, devem falhar) ⚠️

- [X] T061 [P] [US1] Criar fakes `InMemoryAccountRepository` (unicidade de e-mail), `FakePasswordHasher` (hash reversível marcado, espiona chamadas de `verify`) e `FakeTokenIssuer` em `tests/support/fakes/in-memory-account-repository.ts`, `tests/support/fakes/fake-password-hasher.ts` e `tests/support/fakes/fake-token-issuer.ts`
- [X] T062 [P] [US1] Teste unitário de `RegisterAccount` em `tests/unit/modules/accounts/application/register-account.test.ts`: cria conta com saldo `0`, e-mail em lowercase + trim, nome com trim; salva somente o hash; o retorno não contém senha nem hash; e-mail repetido (inclusive com outra caixa) → `EmailAlreadyRegistered`
- [X] T063 [P] [US1] Teste unitário de `Login` em `tests/unit/modules/accounts/application/login.test.ts`: credenciais corretas → `{ accessToken, tokenType: 'Bearer', expiresIn: 3600 }`; senha errada e e-mail inexistente → o mesmo `InvalidCredentials`; com e-mail inexistente o `PasswordHasher.verify` é chamado contra o hash dummy fixo (FR-006, SC-010)
- [X] T064 [P] [US1] Teste unitário de `AuthenticateAccount` em `tests/unit/modules/accounts/application/authenticate-account.test.ts`: `sub` de conta existente → `ok(accountId)`; conta inexistente → `Unauthenticated`
- [X] T065 [P] [US1] Teste de integração do cadastro em `tests/integration/accounts/register.test.ts`: cenário 1 (`201`, corpo com `id`, `name`, `email`, `createdAt` e sem `password`/`passwordHash`; saldo da conta no banco = `0`); cenário 2 (`ANA@Example.com` depois de `ana@example.com` → `409 email-already-registered`); edge cases `400 validation-failed` com `errors[].field` para e-mail inválido, nome vazio/só espaços, nome com 121 caracteres, senha com 7 e com 129 caracteres; cadastro concorrente com o mesmo e-mail (`Promise.all`) → exatamente um `201` e um `409`, uma única linha no banco
- [X] T066 [P] [US1] Teste de integração do login em `tests/integration/accounts/login.test.ts`: cenário 3 (`200` com `accessToken`, `tokenType: "Bearer"`, `expiresIn: 3600`; o `sub` do JWT é o id da conta); cenário 4 (e-mail inexistente e senha errada → `401 invalid-credentials` com corpos idênticos, exceto `requestId`, SC-010); corpo malformado → `400 validation-failed`
- [X] T067 [P] [US1] Teste de integração da autenticação em `tests/integration/accounts/authentication.test.ts`: registra antes de `ready()` a rota auxiliar `GET /__test/protected` com o hook `authenticate` que devolve `{ accountId }`; com token válido → `200` e o `accountId` correto; sem header, `Bearer abc` (malformado), assinatura adulterada, token expirado (assinado com `exp` no passado) e token de conta apagada → `401 unauthenticated` com `WWW-Authenticate: Bearer` (cenário 5 + edge case "token válido de conta inexistente")

### Implementação da User Story 1

- [X] T068 [P] [US1] Definir a entidade `Account` (`id`, `name` "1–120 caracteres, `trim`", `email` "lowercase + `trim`", `passwordHash`, `balance: Money`, `createdAt`) e a função pura `normalizeEmail` em `src/modules/accounts/domain/account.ts`
- [X] T069 [P] [US1] Definir a porta `AccountRepository` (`create(account) → Result<Account, EmailAlreadyRegistered | PersistenceFailure>`, `findByEmail(email) → Result<Account | null, PersistenceFailure>`, `existsById(id) → Result<boolean, PersistenceFailure>`) em `src/modules/accounts/application/account-repository.ts`
- [X] T070 [P] [US1] Definir a porta `PasswordHasher` (`hash(plain) → Promise<string>`, `verify(hash, plain) → Promise<boolean>`) em `src/modules/accounts/application/password-hasher.ts`
- [X] T071 [P] [US1] Definir a porta `TokenIssuer` (`issue(accountId) → { accessToken, expiresIn }`) em `src/modules/accounts/application/token-issuer.ts`
- [X] T072 [US1] Implementar o caso de uso `RegisterAccount` (id via `IdGenerator`, `createdAt` via `Clock`, hash via `PasswordHasher`, saldo `Money.fromCents(0n)`, retorno sem credencial) em `src/modules/accounts/application/register-account.ts`
- [X] T073 [US1] Implementar o caso de uso `Login` (busca por e-mail normalizado; se não existir, `verify` contra um hash argon2id dummy fixo e devolve `InvalidCredentials`; senha errada → `InvalidCredentials`; sucesso → `TokenIssuer.issue`) em `src/modules/accounts/application/login.ts`
- [X] T074 [P] [US1] Implementar o caso de uso `AuthenticateAccount` (`existsById(sub)`; falso → `Unauthenticated`) em `src/modules/accounts/application/authenticate-account.ts`
- [X] T075 [P] [US1] Implementar `PrismaAccountRepository` (`P2002` em `email` → `EmailAlreadyRegistered`; demais → `PersistenceFailure`; nunca loga `passwordHash`) em `src/modules/accounts/infrastructure/prisma-account-repository.ts`
- [X] T076 [P] [US1] Implementar `Argon2PasswordHasher` (`argon2id`, `memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`; exceção no `verify` → `false`) em `src/modules/accounts/infrastructure/argon2-password-hasher.ts`
- [X] T077 [P] [US1] Implementar `JwtTokenIssuer` (recebe a função `sign` do `@fastify/jwt`; HS256, `sub = accountId`, `expiresIn` de `JWT_EXPIRES_IN_SECONDS`) em `src/modules/accounts/infrastructure/jwt-token-issuer.ts`
- [X] T078 [P] [US1] Criar schemas Zod de request/response em `src/modules/accounts/interface/http/account-schemas.ts`: cadastro (`name` `trim().min(1).max(120)`, `email` `z.email()` + `trim().toLowerCase()`, `password` `min(8).max(128)`), resposta de cadastro (`id`, `name`, `email`, `createdAt`), login (`email`, `password`) e resposta de login (`accessToken`, `tokenType: 'Bearer'`, `expiresIn`)
- [X] T079 [US1] Implementar o hook `authenticate` em `src/shared/interface/http/authenticate.ts`: `request.jwtVerify()` (qualquer falha → `Unauthenticated`), depois `AuthenticateAccount` com o `sub`; em sucesso define `request.accountId` (augmentation de tipo do Fastify) e decora `app.authenticate`; erros passam por `sendProblem`
- [X] T080 [US1] Implementar as rotas `POST /v1/accounts` (`201`) e `POST /v1/auth/login` (`200`), ambas com `config.rateLimit` de `rateLimit.auth` req/min por IP, mapeando `Result` por `sendProblem`, em `src/modules/accounts/interface/http/account-routes.ts`
- [X] T081 [US1] Ligar US1 em `src/main/build-app.ts` (registrar `@fastify/jwt` com `JWT_SECRET`, instanciar `PrismaAccountRepository`, `Argon2PasswordHasher`, `JwtTokenIssuer`, os três casos de uso, o hook `authenticate` e as rotas de contas)

**Checkpoint**: T062–T067 passam; US1 funciona sozinha.

---

## Phase 4: User Story 2 - Depósito em reais (Priority: P1)

**Goal**: o cliente deposita reais, o saldo é creditado na hora, a movimentação vai para o ledger e
um e-mail de confirmação é enfileirado e enviado pelo worker.

**Independent Test**: com conta autenticada, depositar R$ 100,00 e verificar o aumento exato do
saldo no banco, a linha `DEPOSIT` no ledger e o job `deposit-confirmation` no spy.

### Testes da User Story 2 (escrever primeiro, devem falhar) ⚠️

- [X] T082 [P] [US2] Criar `FakeEmailSender` (registra mensagens; pode falhar) em `tests/support/fakes/fake-email-sender.ts`
- [X] T083 [P] [US2] Teste unitário de `Deposit` em `tests/unit/modules/wallet/application/deposit.test.ts`: saldo `5000n` + `"100.00"` → `15000n`; ledger `DEPOSIT` com `amount`, `sats = null`, `price = null`, `occurredAt = clock.now()` e `operationId` novo; enfileira `deposit-confirmation` com `amount: "100.00"` **depois** do commit; `amount` inválido → `InvalidAmount` sem chamar a unit of work nem a fila; falha da unit of work → nenhum job; falha ao enfileirar → resultado continua `ok`
- [X] T084 [P] [US2] Teste unitário dos formatadores pt-BR em `tests/unit/modules/notifications/application/templates/format-pt-br.test.ts`: `"200.00"` → `"R$ 200,00"`, `"1500000.50"` → `"R$ 1.500.000,50"`, `"0.00040000"` → `"0,00040000 BTC"` (a partir das strings decimais, sem float)
- [X] T085 [P] [US2] Teste unitário de `SendNotificationEmail` em `tests/unit/modules/notifications/application/send-notification-email.test.ts`: job `deposit-confirmation` gera e-mail para `email`/`name` com assunto "Depósito confirmado", texto e HTML contendo `R$ 100,00`; falha do `EmailSender` → `err` (para o BullMQ refazer)
- [X] T086 [P] [US2] Teste unitário de `BrevoEmailSender` com `fetch` fake em `tests/unit/modules/notifications/infrastructure/brevo-email-sender.test.ts`: `POST https://api.brevo.com/v3/smtp/email` com header `api-key`, remetente `EMAIL_FROM`, destinatário, assunto, `textContent` e `htmlContent`; status não 2xx ou erro de rede → `err`
- [X] T087 [P] [US2] Teste unitário de `isHeartbeatFresh(lastBeatAt, now)` (fresco com < 60 s; arquivo ausente ou ≥ 60 s → falso) em `tests/unit/main/worker-heartbeat.test.ts`
- [X] T088 [P] [US2] Teste de integração do depósito em `tests/integration/wallet/deposit.test.ts`: cenário 1 (saldo `50.00` → depósito `"100.00"` → `201` com `id`, `amount: "100.00"`, `balance: "150.00"`, `occurredAt`; spy com um `deposit-confirmation`); cenário 2 (`"0"`, `"-5"`, `"abc"`, `"10.005"`, `"1e3"`, `"01.00"`, `100` numérico e `amount` ausente → `400 invalid-amount`, saldo inalterado no banco, nenhum ledger novo, nenhum job); cenário 3 (linha `DEPOSIT` em `ledger_entries` com `amount_cents`, `occurred_at`; lida direto no banco porque o extrato é US8); sem token → `401`
- [X] T089 [P] [US2] Teste de integração do worker de notificações em `tests/integration/notifications/notification-worker.test.ts`: um job `deposit-confirmation` enfileirado no Redis real é consumido pelo worker com `FakeEmailSender` e o e-mail é registrado; com o sender falhando na 1ª tentativa, o job é refeito (backoff reduzido no teste) e o e-mail chega; enfileirar duas vezes com o mesmo `operationId` gera um único job; o `jobId` `<name>-<operationId>` é aceito pelo BullMQ (sem `Custom Id cannot contain :`)

### Implementação da User Story 2

- [X] T090 [US2] Implementar o caso de uso `Deposit` (`Money.fromDecimalString`; `runForAccount`: `balance.add`, `setBalance`, `appendLedgerEntry(DEPOSIT)`; após `ok`, `NotificationQueue.enqueue(deposit-confirmation)` com `requestId`; falha ao enfileirar só é logada; retorna `{ entryId, amount, balance, occurredAt }`) em `src/modules/wallet/application/deposit.ts`
- [X] T091 [P] [US2] Definir a porta `EmailSender` (`send({ to, toName, subject, text, html }) → Promise<Result<void, Unexpected>>`) em `src/modules/notifications/application/email-sender.ts`
- [X] T092 [P] [US2] Implementar `formatBrl(decimalString)` e `formatBtc(decimalString)` em pt-BR por manipulação de string em `src/modules/notifications/application/templates/format-pt-br.ts`
- [X] T093 [US2] Implementar o template `depositConfirmation(payload) → { subject: 'Depósito confirmado', text, html }` em `src/modules/notifications/application/templates/deposit-confirmation.ts`
- [X] T094 [US2] Implementar o caso de uso `SendNotificationEmail` (escolhe o template por `name` do job com `switch` exaustivo e chama `EmailSender`) em `src/modules/notifications/application/send-notification-email.ts`
- [X] T095 [P] [US2] Implementar `SmtpEmailSender` (nodemailer com `SMTP_HOST`/`SMTP_PORT`, remetente `EMAIL_FROM`; exceção → `err`) em `src/modules/notifications/infrastructure/smtp-email-sender.ts`
- [X] T096 [P] [US2] Implementar `BrevoEmailSender` (`fetch` injetado, `AbortSignal.timeout(5000)`) em `src/modules/notifications/infrastructure/brevo-email-sender.ts`
- [X] T097 [US2] Implementar `createNotificationWorker({ connection, sendNotificationEmail, logger })` (BullMQ `Worker` da fila `notifications`; `logger.child({ requestId, jobId })`; `err` do caso de uso → lança para o BullMQ refazer; evento `failed` na última tentativa → log `error`) em `src/modules/notifications/infrastructure/bullmq-notification-worker.ts`
- [X] T098 [P] [US2] Criar schemas Zod de depósito (`{ amount: moneyString }`; resposta `{ id, amount, balance, occurredAt }`) em `src/modules/wallet/interface/http/wallet-schemas.ts`
- [X] T099 [US2] Implementar a rota `POST /v1/deposits` (`onRequest: app.authenticate`, usa `request.accountId` e `request.id`, `201`) em `src/modules/wallet/interface/http/wallet-routes.ts`
- [X] T100 [US2] Ligar US2 em `src/main/build-app.ts` (instanciar `Deposit` com `PrismaFinancialUnitOfWork`, `Clock`, `IdGenerator`, `NotificationQueue`; registrar as rotas de carteira)
- [X] T101 [P] [US2] Implementar `writeHeartbeat(path)` (grava `Date.now()` em `/tmp/worker-heartbeat`) e `isHeartbeatFresh(lastBeatAt, now, maxAgeMs = 60000)` em `src/main/worker-heartbeat.ts`
- [X] T102 [US2] Implementar o composition root do worker em `src/main/worker.ts`: `loadEnv`, Redis, `EmailSender` escolhido por `EMAIL_PROVIDER=brevo|smtp`, `SendNotificationEmail`, `createNotificationWorker`, heartbeat a cada 15 s; `SIGTERM`/`SIGINT` → `worker.close()` (termina jobs em andamento) e fecha conexões
- [X] T103 [US2] Implementar `src/main/worker-healthcheck.ts` (lê `/tmp/worker-heartbeat`; `process.exit(isHeartbeatFresh(...) ? 0 : 1)`)

**Checkpoint**: T083–T089 passam; depósito, e-mail e worker funcionam com US1.

---

## Phase 5: User Story 3 - Consulta de saldo (Priority: P1)

**Goal**: o cliente consulta o saldo disponível em reais.

**Independent Test**: conta nova → `"0.00"`; após depósitos conhecidos → soma exata. (O cenário 2,
com compra, é verificado em T127 da US5.)

### Testes da User Story 3 (escrever primeiro, devem falhar) ⚠️

- [X] T104 [P] [US3] Teste unitário de `GetBalance` (saldo lido pela porta e devolvido como `Money`; `PersistenceFailure` propagado) em `tests/unit/modules/wallet/application/get-balance.test.ts`
- [X] T105 [P] [US3] Teste de integração em `tests/integration/wallet/balance.test.ts`: cenário 1 (conta nova → `200 {"balance":"0.00"}`); depósitos de `"100.00"` e `"200.00"` → `"300.00"`; sem token → `401`; o saldo de outra conta não interfere

### Implementação da User Story 3

- [X] T106 [P] [US3] Definir a porta `BalanceReader` (`getBalance(accountId) → Result<Money, Unauthenticated | PersistenceFailure>`) em `src/modules/wallet/application/balance-reader.ts`
- [X] T107 [US3] Implementar o caso de uso `GetBalance` em `src/modules/wallet/application/get-balance.ts`
- [X] T108 [P] [US3] Implementar `PrismaBalanceReader` (lê `balance_cents` sem lock) em `src/modules/wallet/infrastructure/prisma-balance-reader.ts`
- [X] T109 [US3] Acrescentar o schema de resposta `{ balance }` em `src/modules/wallet/interface/http/wallet-schemas.ts` e a rota autenticada `GET /v1/balance` em `src/modules/wallet/interface/http/wallet-routes.ts`
- [X] T110 [US3] Ligar `PrismaBalanceReader` e `GetBalance` em `src/main/build-app.ts`

**Checkpoint**: T104–T105 passam.

---

## Phase 6: User Story 4 - Cotação atual (Priority: P1)

**Goal**: cotação atual (compra, venda, instante) com idade ≤ 60 s, compartilhada via Redis, com
lock anti-thundering-herd; fonte indisponível → `503 quote-unavailable`.

**Independent Test**: com `FakeQuoteProvider`, consultar a cotação e verificar os dois preços e
`quotedAt` ≤ agora; com a fonte falhando e sem cache fresco → `503` com `Retry-After: 10`.

### Testes da User Story 4 (escrever primeiro, devem falhar) ⚠️

- [ ] T111 [P] [US4] Criar `FakeQuoteProvider` (cotação configurável, modo de falha, contador de chamadas, atraso opcional) e `InMemoryQuoteCache` (simula `quote:current` e o lock com dono) em `tests/support/fakes/fake-quote-provider.ts` e `tests/support/fakes/in-memory-quote-cache.ts`
- [ ] T112 [P] [US4] Teste unitário de `GetCurrentQuote` em `tests/unit/modules/quotes/application/get-current-quote.test.ts`: cache com `fetchedAt` de 60 s atrás → usa sem chamar a fonte; 61 s → obtém o lock, busca, grava e libera o lock; lock ocupado → espera em ciclos de 100 ms até 2,5 s por cache novo e o usa; lock ocupado e nada novo em 2,5 s → `QuoteUnavailable` sem chamar a fonte; fonte falha e sem cache ≤ 60 s → `QuoteUnavailable`; duas chamadas simultâneas no mesmo processo → uma única chamada à fonte (single-flight)
- [ ] T113 [P] [US4] Teste unitário de `MercadoBitcoinQuoteProvider` com `fetch` fake em `tests/unit/modules/quotes/infrastructure/mercado-bitcoin-quote-provider.test.ts`: `{"ticker":{"buy":"432868.00000000","sell":"432869.00000000","date":1793150956}}` → `buyPrice = 43286800n` (de `ticker.buy`), `sellPrice = 43286900n` (de `ticker.sell`), `quotedAt` = `date` em segundos Unix; `"432868.12999999"` → `43286812n` (truncamento, sem float); campo ausente, preço ≤ 0, `buy > sell`, status ≠ 2xx, timeout de 2 s e erro de rede → `QuoteUnavailable`
- [ ] T114 [P] [US4] Teste de integração do cache Redis em `tests/integration/quotes/redis-quote-cache.test.ts`: `quote:current` gravado com TTL de 120 s e preços como string; `quote:refresh:lock` com `NX PX 3000` (segunda aquisição falha); liberar só remove o lock do próprio dono
- [ ] T115 [P] [US4] Teste de integração em `tests/integration/quotes/current-quote.test.ts`: cenário 1 (`200` com `buyPrice: "432868.00"`, `sellPrice: "432869.00"` e `quotedAt` ISO ≤ agora); cenário 2 (fonte falhando e Redis vazio → `503 quote-unavailable` com `Retry-After: 10`); cotação em cache há 30 s com a fonte falhando → `200` com a cotação do cache; sem token → `401`

### Implementação da User Story 4

- [ ] T116 [P] [US4] Definir a porta `QuoteProvider` (`fetchCurrent() → Promise<Result<Quote, QuoteUnavailable>>`) em `src/modules/quotes/application/quote-provider.ts`
- [ ] T117 [P] [US4] Definir a porta `QuoteCache` (`getCurrent()`, `setCurrent(quote)`, `tryAcquireRefreshLock() → Result<lockToken | null>`, `releaseRefreshLock(token)`) em `src/modules/quotes/application/quote-cache.ts`
- [ ] T118 [US4] Implementar o caso de uso `GetCurrentQuote` (algoritmo de research.md R8: cache ≤ 60 s → usa; senão lock `NX`; dono busca, grava e libera; não dono espera até 2,5 s em ciclos de 100 ms e, sem cache novo, devolve `QuoteUnavailable` sem buscar na fonte; single-flight por processo com uma promise compartilhada; falha sem cache fresco → `QuoteUnavailable`) em `src/modules/quotes/application/get-current-quote.ts`
- [ ] T119 [P] [US4] Implementar `MercadoBitcoinQuoteProvider` (`fetch` injetado, `QUOTE_SOURCE_URL`, `AbortSignal.timeout(2000)`, conversão string → centavos por truncamento, `fetchedAt = clock.now()`; qualquer falha → `QuoteUnavailable`) em `src/modules/quotes/infrastructure/mercado-bitcoin-quote-provider.ts`
- [ ] T120 [P] [US4] Implementar `RedisQuoteCache` (chave `quote:current` com JSON `{ buyPriceCents, sellPriceCents, quotedAt, fetchedAt }` em strings e TTL 120 s; `quote:refresh:lock` com `SET NX PX 3000` e token do dono; liberação por script Lua compare-and-delete; exceções do Redis → cache ausente) em `src/modules/quotes/infrastructure/redis-quote-cache.ts`
- [ ] T121 [P] [US4] Criar o schema Zod de resposta `{ buyPrice, sellPrice, quotedAt }` em `src/modules/quotes/interface/http/quote-schemas.ts`
- [ ] T122 [US4] Implementar a rota autenticada `GET /v1/quotes/current` em `src/modules/quotes/interface/http/quote-routes.ts`
- [ ] T123 [US4] Ligar US4 em `src/main/build-app.ts` (`ApiDependencies.quoteProvider`, `RedisQuoteCache`, `GetCurrentQuote`, rotas de cotação), em `src/main/api.ts` (`MercadoBitcoinQuoteProvider` com `globalThis.fetch`) e em `tests/support/test-app.ts` (`FakeQuoteProvider` como padrão)

**Checkpoint**: T112–T115 passam.

---

## Phase 7: User Story 5 - Compra de bitcoin (Priority: P1)

**Goal**: comprar BTC pela cotação de venda, debitando o saldo e registrando investimento e
movimentação de forma atômica, com e-mail de confirmação; saldo nunca negativo sob concorrência.

**Independent Test**: depositar R$ 1.000,00, comprar R$ 500,00 com venda a R$ 500.000,00 e verificar
saldo `500.00`, investimento de `0.00100000` BTC, linha `PURCHASE` e job `purchase-confirmation`.

### Testes da User Story 5 (escrever primeiro, devem falhar) ⚠️

- [ ] T124 [P] [US5] Teste unitário da regra de compra em `tests/unit/modules/investments/domain/purchase.test.ts`: `calculatePurchase(amount = 50000n, sellPrice = 50000000n, balance = 100000n)` → `sats = 100000n` (`(amountCents × SATS) ÷↓ price`); resultado com `< 1` sat (ex.: R$ 0,01 a R$ 2.000.000,00) → `InvalidAmount`; `amountCents > balance` (`10001n` com saldo `10000n`) → `InsufficientBalance`
- [ ] T125 [P] [US5] Teste unitário de `PurchaseBitcoin` em `tests/unit/modules/investments/application/purchase-bitcoin.test.ts`: `QuoteUnavailable` → nenhuma chamada à unit of work nem à fila; sucesso → saldo debitado, `Investment(ACTIVE, PURCHASE, invested = amount, purchasePrice = sellPrice, sats, purchasedAt = now, fifoSequence = próximo)`, ledger `PURCHASE` com `investmentId`, job `purchase-confirmation` com `amountInvested`, `btcAmount`, `price` depois do commit; `InsufficientBalance`/`InvalidAmount` → nenhum ledger, nenhum investimento, nenhum job
- [ ] T126 [P] [US5] Teste unitário do template de compra (assunto "Compra de bitcoin realizada", contém `R$ 500,00` e `0,00100000 BTC`) em `tests/unit/modules/notifications/application/templates/purchase-confirmation.test.ts`
- [ ] T127 [P] [US5] Teste de integração da compra em `tests/integration/investments/purchase.test.ts`: cenário 1 (saldo `1000.00`, venda `500000.00`, compra `"500.00"` → `201` com `amountInvested: "500.00"`, `btcAmount: "0.00100000"`, `price: "500000.00"`, `purchasedAt`, `balance: "500.00"`; linha em `investments` com `status = ACTIVE`, `origin = PURCHASE`; linha `PURCHASE` no ledger; job no spy); cenário 2 (saldo `100.00`, compra `"100.01"` → `422 insufficient-balance`, saldo, investimentos e ledger inalterados, sem job); cenário 3 (`"0"`, `"-5"`, `"abc"`, `"10.005"` → `400 invalid-amount`, sem efeito); cenário 4 (fonte falhando e sem cache → `503 quote-unavailable`, sem efeito); compra < 1 satoshi → `400 invalid-amount`; US3 cenário 2 (depósitos `300.00`, compra `120.00` → `GET /v1/balance` = `"180.00"`)
- [ ] T128 [P] [US5] Teste de integração de concorrência em `tests/integration/investments/purchase-concurrency.test.ts`: cenário 5 (saldo `100.00`, duas compras simultâneas de `"100.00"` com `Promise.all` → exatamente um `201` e um `422`; saldo final `"0.00"`; um investimento); 10 compras simultâneas de `"10.00"` com saldo `50.00` → exatamente 5 aceitas, saldo nunca negativo

### Implementação da User Story 5

- [ ] T129 [P] [US5] Definir a entidade `Investment` em `src/modules/investments/domain/investment.ts`: `id`, `accountId`, `fifoSequence: bigint` ("da sequence `investment_fifo_seq` na compra; **copiado** no reinvestimento (FR-029)"), `purchasedAt` ("instante da compra; **herdado** no reinvestimento (FR-029)"), `invested: Money` ("`> 0` na compra; `≥ 0` no reinvestimento"), `purchasePrice: BtcPrice` ("cotação de venda usada na compra; herdada no reinvestimento"), `sats: BitcoinAmount` ("`CHECK (sats > 0)`"), `status: 'ACTIVE' | 'CLOSED'`, `origin: 'PURCHASE' | 'REINVESTMENT'`, `sourceInvestmentId: string | null` ("obrigatório se `origin = REINVESTMENT`"), `closedAt: Date | null` ("preenchido ao encerrar"); construtor `createPurchaseInvestment(...)`
- [ ] T130 [US5] Implementar a função pura `calculatePurchase(amount: Money, sellPrice: BtcPrice, balance: Money) → Result<{ sats, newBalance }, InvalidAmount | InsufficientBalance>` (verifica primeiro `sats < 1` → `InvalidAmount`, depois saldo) em `src/modules/investments/domain/purchase.ts`
- [ ] T131 [US5] Estender `FinancialTransaction` com `nextFifoSequence(): Promise<bigint>` e `createInvestment(investment: Investment)` em `src/shared/application/financial-unit-of-work.ts`
- [ ] T132 [US5] Estender `InMemoryFinancialUnitOfWork` com investimentos e sequence FIFO em memória em `tests/support/fakes/in-memory-financial-unit-of-work.ts`
- [ ] T133 [US5] Estender `PrismaFinancialUnitOfWork` com `nextFifoSequence` (`$queryRaw\`SELECT nextval('investment_fifo_seq')\``) e `createInvestment` dentro da mesma transação em `src/shared/infrastructure/prisma/prisma-financial-unit-of-work.ts`
- [ ] T134 [US5] Implementar o caso de uso `PurchaseBitcoin` (`Money.fromDecimalString`; `GetCurrentQuote` **antes** da transação; `runForAccount`: `calculatePurchase` com o saldo travado, `setBalance`, `createInvestment`, `appendLedgerEntry(PURCHASE)` com o mesmo `operationId`; depois do commit enfileira `purchase-confirmation`; retorna `{ investmentId, amountInvested, btcAmount, price, purchasedAt, balance }`) em `src/modules/investments/application/purchase-bitcoin.ts`
- [ ] T135 [P] [US5] Implementar o template `purchaseConfirmation` (assunto "Compra de bitcoin realizada"; valor investido em R$ e BTC comprado) em `src/modules/notifications/application/templates/purchase-confirmation.ts` e incluí-lo no `switch` de `src/modules/notifications/application/send-notification-email.ts`
- [ ] T136 [P] [US5] Criar schemas Zod de compra (`{ amount: moneyString }`; resposta `{ investmentId, amountInvested, btcAmount, price, purchasedAt, balance }`) em `src/modules/investments/interface/http/investment-schemas.ts`
- [ ] T137 [US5] Implementar a rota autenticada `POST /v1/purchases` (`201`) em `src/modules/investments/interface/http/investment-routes.ts`
- [ ] T138 [US5] Ligar `PurchaseBitcoin` e as rotas de investimentos em `src/main/build-app.ts`

**Checkpoint**: T124–T128 passam. **Fim das stories P1: o MVP do produto está completo.**

---

## Phase 8: User Story 6 - Posição dos investimentos (Priority: P2)

**Goal**: listar investimentos ativos com data, valor investido, cotação da compra, variação
percentual e valor bruto atual pela cotação de compra atual.

**Independent Test**: com investimentos de cotações conhecidas e cotação atual fixa no fake,
conferir `priceVariationPercent` e `currentGrossValue`.

### Testes da User Story 6 (escrever primeiro, devem falhar) ⚠️

- [ ] T139 [P] [US6] Teste unitário da regra de posição em `tests/unit/modules/investments/domain/position.test.ts`: `grossValue = (sats × buyNow) ÷↓ SATS` (100000 sats a `55000000n` → `55000n`); `variationBp = trunc((buyNow − purchasePrice) × 10000 / purchasePrice)` com truncamento em direção a zero; formatação `1000` → `"10.00"`, `-100` → `"-1.00"`, `2500` → `"25.00"`, `-50` → `"-0.50"`, `0` → `"0.00"`; 1/3 de variação negativa trunca para zero, não para baixo
- [ ] T140 [P] [US6] Teste unitário de `ListPositions` em `tests/unit/modules/investments/application/list-positions.test.ts`: `QuoteUnavailable` propagado; lista vazia com cotação ok → `investments: []`; usa `buyPrice` (não `sellPrice`) da cotação atual; ordem por `fifoSequence` ascendente
- [ ] T141 [P] [US6] Teste de integração em `tests/integration/investments/positions.test.ts`: cenário 1 (0,001 BTC a `500000.00`, compra atual `550000.00` → `priceVariationPercent: "10.00"`, `currentGrossValue: "550.00"`); cenário 2 (comprado com venda `500000.00`, compra atual `495000.00` → `"-1.00"` e `"495.00"`); cenário 3 (sem investimentos → `investments: []`); cenário 4 (investimento `CLOSED` inserido por fixture não aparece); resposta inclui `quote: { buyPrice, quotedAt }`; ordem FIFO; fonte falhando → `503`; investimentos de outra conta não aparecem

### Implementação da User Story 6

- [ ] T142 [P] [US6] Implementar as funções puras `calculateGrossValue(sats, buyPrice) → Money`, `calculateVariationBasisPoints(purchasePrice, buyPrice) → bigint` e `formatBasisPoints(bp) → string` em `src/modules/investments/domain/position.ts`
- [ ] T143 [P] [US6] Definir a porta `InvestmentReader` (`listActive(accountId) → Result<Investment[], PersistenceFailure>`, ordenado por `fifoSequence` ASC) em `src/modules/investments/application/investment-reader.ts`
- [ ] T144 [US6] Implementar o caso de uso `ListPositions` (`GetCurrentQuote` + `InvestmentReader`; monta cada item com `purchasedAt`, `amountInvested`, `btcAmount`, `purchasePrice`, `priceVariationPercent`, `currentGrossValue`) em `src/modules/investments/application/list-positions.ts`
- [ ] T145 [P] [US6] Implementar `PrismaInvestmentReader` (`WHERE account_id = ? AND status = 'ACTIVE' ORDER BY fifo_sequence ASC`) em `src/modules/investments/infrastructure/prisma-investment-reader.ts`
- [ ] T146 [US6] Acrescentar o schema de resposta da posição em `src/modules/investments/interface/http/investment-schemas.ts` e a rota autenticada `GET /v1/investments` em `src/modules/investments/interface/http/investment-routes.ts`
- [ ] T147 [US6] Ligar `PrismaInvestmentReader` e `ListPositions` em `src/main/build-app.ts`

**Checkpoint**: T139–T141 passam.

---

## Phase 9: User Story 7 - Venda (resgate) de bitcoin (Priority: P2)

**Goal**: resgatar um valor em reais com liquidação FIFO pela cotação de compra, crédito exato do
valor solicitado, reinvestimento do residual (herdando data, cotação e posição FIFO) e e-mail.

**Independent Test**: com dois investimentos conhecidos, resgatar um valor que consuma o primeiro
inteiro e parte do segundo; conferir saldo, investimentos remanescentes, ledger e job.

### Testes da User Story 7 (escrever primeiro, devem falhar) ⚠️

- [ ] T148 [P] [US7] Teste unitário de `planRedemption` em `tests/unit/modules/investments/domain/redemption.test.ts`: cenário 1 (A vale R$ 300,00 e B R$ 400,00; resgate de R$ 300,00 → A fechado inteiro, B intacto, sem reinvestimento); cenário 2 (resgate de R$ 500,00 → A fechado, B fechado e reinvestido com a cotação original de B); cenário 3 (B 100000 sats a `40000000n`, compra atual `50000000n`, resgate `20000n` → `toSell = 40000`, residual `60000` sats, `invested = 24000n`, mesmo `purchasedAt` e `fifoSequence` de B, `source = B.id`); edge case R$ 100,00 a R$ 350.000,00 → `toSell = 28572` (arredondado para cima); `available = (Σ sats × price) ÷↓ SATS` sobre o total, e não a soma dos pisos; `amount > available` → `RedemptionExceedsAvailable`; sem investimentos → `RedemptionExceedsAvailable`; `amount = available` → `toSell = Σ sats`, tudo fechado, sem reinvestimento, inclusive quando o teto daria menos (100001 sats, compra atual `50000000n`, resgate `50000n` → `toSell = 100001`, não `100000`)
- [ ] T149 [P] [US7] Teste baseado em propriedades (`fast-check`) de `planRedemption` em `tests/unit/modules/investments/domain/redemption.property.test.ts`, para carteiras, preços e valores aleatórios válidos: (1) `Σ sats vendidos = toSell ≤ Σ sats ativos antes`; (2) `Σ sats ativos depois = Σ sats ativos antes − toSell`; (3) no máximo um investimento é parcialmente liquidado; (4) o crédito é exatamente `amountCents`; (5) `amountCents = available` sempre vende `Σ sats` e não gera reinvestimento
- [ ] T150 [P] [US7] Teste unitário de `RedeemBitcoin` em `tests/unit/modules/investments/application/redeem-bitcoin.test.ts`: usa `buyPrice`; investimentos lidos dentro da transação; fecha os consumidos com `closedAt = now`; cria o reinvestimento; ledger `REDEMPTION` (`amount`, `sats = toSell`, `price = buyPrice`) e `REINVESTMENT` (`invested`, residual, cotação original, `investmentId` do novo) com o mesmo `operationId`; saldo `+amount`; `redemption-confirmation` com `amountRedeemed` e `btcSold` após o commit; `RedemptionExceedsAvailable`/`QuoteUnavailable`/`InvalidAmount` → nada alterado, sem job
- [ ] T151 [P] [US7] Teste unitário do template de resgate (assunto "Resgate realizado", contém `0,00040000 BTC` e `R$ 200,00`) em `tests/unit/modules/notifications/application/templates/redemption-confirmation.test.ts`
- [ ] T152 [P] [US7] Teste de integração em `tests/integration/investments/redemption.test.ts`: cenários 1 a 5 da US7 pela API (`201` com `redemptionId`, `amountRedeemed`, `btcSold`, `price`, `occurredAt`, `balance`, `closedInvestmentIds`, `reinvestment` ou `null`); cenário 3 confere no banco que o novo investimento tem `origin = REINVESTMENT`, `source_investment_id = B`, mesmo `purchased_at` e `fifo_sequence` de B, e continua primeiro em `GET /v1/investments`; cenário 4 (`"700.01"` com valor total de R$ 700,00 → `422 redemption-exceeds-available`, nada alterado); resgate sem investimentos → `422`; ledger com `REDEMPTION` e `REINVESTMENT` distintos e o mesmo `operation_id`; job com `btcSold` e `amountRedeemed`; `"10.005"` → `400 invalid-amount`; fonte falhando → `503`
- [ ] T153 [P] [US7] Teste de integração de concorrência em `tests/integration/investments/redemption-concurrency.test.ts`: dois resgates simultâneos cuja soma excede o disponível → um `201` e um `422`; resgate e compra simultâneos na mesma conta → ambos consistentes, saldo nunca negativo, `Σ sats` ativos = comprado − vendido (nenhum BTC vendido em duplicidade)

### Implementação da User Story 7

- [ ] T154 [US7] Implementar a função pura `planRedemption(amount: Money, buyPrice: BtcPrice, activeInvestments: Investment[], now) → Result<RedemptionPlan, RedemptionExceedsAvailable>` exatamente como data-model.md › Resgate FIFO com reinvestimento (`toSell = (amountCents × SATS) ÷↑ price`, exceto `amountCents = available` → `toSell = Σ sats`; percorre por `fifoSequence` ASC; `taken = min(inv.sats, remaining)`; liquidação parcial gera `Investment(ACTIVE, REINVESTMENT, sats = residual, purchasePrice = inv.purchasePrice, invested = (residual × inv.purchasePrice) ÷↓ SATS, purchasedAt = inv.purchasedAt, fifoSequence = inv.fifoSequence, source = inv.id)`) em `src/modules/investments/domain/redemption.ts`
- [ ] T155 [US7] Estender `FinancialTransaction` com `listActiveInvestments(): Promise<Investment[]>` (ordenado por `fifoSequence` ASC) e `closeInvestment(id, closedAt)` em `src/shared/application/financial-unit-of-work.ts`
- [ ] T156 [US7] Estender `InMemoryFinancialUnitOfWork` com `listActiveInvestments` e `closeInvestment` em `tests/support/fakes/in-memory-financial-unit-of-work.ts`
- [ ] T157 [US7] Estender `PrismaFinancialUnitOfWork` com `listActiveInvestments` (`WHERE account_id = ? AND status = 'ACTIVE' ORDER BY fifo_sequence ASC`, depois do lock da conta) e `closeInvestment` (atualiza apenas `status = CLOSED` e `closed_at`); fechar o original **antes** de criar o reinvestimento, por causa do índice único parcial `(account_id, fifo_sequence) WHERE status = 'ACTIVE'`, em `src/shared/infrastructure/prisma/prisma-financial-unit-of-work.ts`
- [ ] T158 [US7] Implementar o caso de uso `RedeemBitcoin` (`Money.fromDecimalString`; `GetCurrentQuote` antes da transação; `runForAccount`: `listActiveInvestments`, `planRedemption`, fechar os consumidos, criar o reinvestimento, `setBalance(balance + amount)`, `appendLedgerEntry(REDEMPTION)` e `appendLedgerEntry(REINVESTMENT)` com o mesmo `operationId`; depois do commit enfileira `redemption-confirmation`; retorna o corpo de contracts/http-api.md com `redemptionId = operationId`) em `src/modules/investments/application/redeem-bitcoin.ts`
- [ ] T159 [P] [US7] Implementar o template `redemptionConfirmation` (assunto "Resgate realizado"; BTC vendido e valor resgatado em R$) em `src/modules/notifications/application/templates/redemption-confirmation.ts` e incluí-lo no `switch` de `src/modules/notifications/application/send-notification-email.ts`
- [ ] T160 [US7] Acrescentar os schemas de resgate (`{ amount: moneyString }`; resposta com `reinvestment` anulável) em `src/modules/investments/interface/http/investment-schemas.ts` e a rota autenticada `POST /v1/redemptions` (`201`) em `src/modules/investments/interface/http/investment-routes.ts`
- [ ] T161 [US7] Ligar `RedeemBitcoin` em `src/main/build-app.ts`

**Checkpoint**: T148–T153 passam.

---

## Phase 10: User Story 8 - Extrato (Priority: P2)

**Goal**: listar depósitos, compras, resgates e reinvestimentos em ordem cronológica, com intervalo
de datas opcional (padrão 90 dias, máximo 366) em `America/Sao_Paulo`, sem paginação.

**Independent Test**: com movimentações em datas conhecidas (via `FakeClock` ou fixtures), consultar
com e sem intervalo e conferir o filtro, a ordem e os campos.

### Testes da User Story 8 (escrever primeiro, devem falhar) ⚠️

- [ ] T162 [P] [US8] Teste unitário de `resolveStatementRange(from?, to?, today)` em `tests/unit/modules/statement/domain/date-range.test.ts`: nenhuma → `[today − 89, today]`; só `from` → `[from, today]`; só `to` → `[to − 89, to]`; ambas → `[from, to]`; `start > end` → `InvalidDateRange`; intervalo de 366 dias inclusivos ok e de 367 → `InvalidDateRange`; `from` no futuro além de `today` → `InvalidDateRange` (start > end)
- [ ] T163 [P] [US8] Teste unitário de `ListStatement` em `tests/unit/modules/statement/application/list-statement.test.ts`: converte o intervalo para `[clock.startOfDay(start), clock.startOfDay(end + 1))`; repassa ao reader; devolve `from`/`to` resolvidos; datas malformadas → `InvalidDateRange`
- [ ] T164 [P] [US8] Teste de integração em `tests/integration/statement/statement.test.ts`: cenário 1 (movimentações há 10 e há 100 dias, criadas com `FakeClock` → sem intervalo só aparece a de 10 dias); cenário 2 (intervalo com bordas inclusivas, incluindo uma movimentação às 23:59 de São Paulo do último dia, que é 02:59Z do dia seguinte); cenário 3 (só `from` de 30 dias atrás); cenário 4 (`from > to`, `from=2026-13-01`, `to=27/10/2026` e intervalo de 367 dias → `400 invalid-date-range`); fluxo depósito → compra → resgate parcial gera 4 entradas `DEPOSIT`, `PURCHASE`, `REDEMPTION`, `REINVESTMENT` em ordem `occurredAt` ASC, `id` ASC, com `btcAmount`/`price` `null` no depósito e `REINVESTMENT` com o `price` da compra original; entradas de outra conta não aparecem; resposta traz `from`/`to` resolvidos

### Implementação da User Story 8

- [ ] T165 [US8] Implementar `DateRange` e `resolveStatementRange(from: CivilDate | undefined, to: CivilDate | undefined, today: CivilDate) → Result<DateRange, InvalidDateRange>` (invariantes "`start ≤ end`, `≤ 366 dias`") em `src/modules/statement/domain/date-range.ts`
- [ ] T166 [P] [US8] Definir a porta `StatementReader` (`list(accountId, startInclusive: Date, endExclusive: Date) → Result<LedgerEntry[], PersistenceFailure>`) em `src/modules/statement/application/statement-reader.ts`
- [ ] T167 [US8] Implementar o caso de uso `ListStatement` (`CivilDate.parse` dos parâmetros → `InvalidDateRange`; `resolveStatementRange` com `clock.today()`; limites UTC via `clock.startOfDay`) em `src/modules/statement/application/list-statement.ts`
- [ ] T168 [P] [US8] Implementar `PrismaStatementReader` (`occurred_at >= start AND occurred_at < end`, `ORDER BY occurred_at ASC, id ASC`, sem paginação) em `src/modules/statement/infrastructure/prisma-statement-reader.ts`
- [ ] T169 [P] [US8] Criar schemas Zod (`querystring { from?: dateParam, to?: dateParam }`; resposta `{ from, to, entries: [{ id, type, amount, btcAmount | null, price | null, occurredAt }] }`) em `src/modules/statement/interface/http/statement-schemas.ts`
- [ ] T170 [US8] Implementar a rota autenticada `GET /v1/statement` em `src/modules/statement/interface/http/statement-routes.ts`
- [ ] T171 [US8] Ligar `PrismaStatementReader`, `ListStatement` e as rotas de extrato em `src/main/build-app.ts`

**Checkpoint**: T162–T164 passam.

---

## Phase 11: User Story 9 - Volume diário (Priority: P3)

**Goal**: total de BTC comprado e vendido hoje (em `America/Sao_Paulo`) por todos os clientes, sem
dados individuais; reinvestimentos não contam.

**Independent Test**: duas contas com compras e um resgate conhecidos hoje; conferir as somas exatas.

### Testes da User Story 9 (escrever primeiro, devem falhar) ⚠️

- [ ] T172 [P] [US9] Teste unitário de `GetDailyVolume` em `tests/unit/modules/investments/application/get-daily-volume.test.ts`: consulta `[clock.startOfDay(today), clock.startOfDay(today + 1))`; devolve `{ date, btcBought, btcSold }`; sem operações → zeros
- [ ] T173 [P] [US9] Teste de integração em `tests/integration/investments/daily-volume.test.ts`: cenário 1 (fixtures `PURCHASE` de 100000 e 200000 sats e `REDEMPTION` de 50000 sats hoje em contas distintas → `btcBought: "0.00300000"`, `btcSold: "0.00050000"`); `REINVESTMENT` hoje não conta; `PURCHASE` às 23:30 de ontem em São Paulo (02:30Z de hoje) não conta; cenário 2 (nada hoje → `"0.00000000"` nos dois); cenário 3 (a resposta só tem as chaves `date`, `btcBought`, `btcSold`)

### Implementação da User Story 9

- [ ] T174 [P] [US9] Definir a porta `VolumeReader` (`sumSats(start, end) → Result<{ bought: BitcoinAmount, sold: BitcoinAmount }, PersistenceFailure>`) em `src/modules/investments/application/volume-reader.ts`
- [ ] T175 [US9] Implementar o caso de uso `GetDailyVolume` em `src/modules/investments/application/get-daily-volume.ts`
- [ ] T176 [P] [US9] Implementar `PrismaVolumeReader` (`groupBy type` com `_sum.sats` em `type IN ('PURCHASE', 'REDEMPTION')` e `occurred_at` no intervalo; usa o índice `(type, occurred_at)`) em `src/modules/investments/infrastructure/prisma-volume-reader.ts`
- [ ] T177 [US9] Acrescentar o schema `{ date, btcBought, btcSold }` em `src/modules/investments/interface/http/investment-schemas.ts` e a rota autenticada `GET /v1/volume/daily` em `src/modules/investments/interface/http/investment-routes.ts`
- [ ] T178 [US9] Ligar `PrismaVolumeReader` e `GetDailyVolume` em `src/main/build-app.ts`

**Checkpoint**: T172–T173 passam.

---

## Phase 12: User Story 10 - Histórico de cotação (Priority: P3)

**Goal**: snapshot de cotação a cada 10 min alinhado ao relógio, histórico de 24 h (até 144 pontos,
sem inventar pontos ausentes) com cache, e expurgo diário de registros com mais de 90 dias.

**Independent Test**: com snapshots conhecidos nas últimas 25 h (alguns slots faltando), consultar o
histórico e conferir quantidade, alinhamento, ordem e omissões; executar o expurgo e conferir a remoção.

### Testes da User Story 10 (escrever primeiro, devem falhar) ⚠️

- [ ] T179 [P] [US10] Teste unitário de `floorToSlot` (`13:27:45.123Z` → `13:20:00.000Z`; `13:20:00.000Z` → igual; `13:29:59.999Z` → `13:20:00.000Z`) em `tests/unit/modules/quotes/domain/quote-slot.test.ts`
- [ ] T180 [P] [US10] Teste unitário de `RecordQuoteSnapshot` em `tests/unit/modules/quotes/application/record-quote-snapshot.test.ts`: `slotAt = floorToSlot(scheduledAt)` (o instante agendado, não o da nova tentativa); grava o snapshot, atualiza a cotação atual no cache e invalida o histórico; fonte falha → `err` (para o BullMQ refazer) sem gravar nada
- [ ] T181 [P] [US10] Teste unitário de `PurgeOldQuotes` (corte = `now − 90 dias`; devolve a quantidade removida) em `tests/unit/modules/quotes/application/purge-old-quotes.test.ts`
- [ ] T182 [P] [US10] Teste unitário de `GetQuoteHistory` em `tests/unit/modules/quotes/application/get-quote-history.test.ts`: cache presente → usa sem ir ao repositório; ausente → lê `slotAt > now − 24h` em ordem ascendente, grava no cache e devolve; falha do cache → cai para o repositório
- [ ] T183 [P] [US10] Teste de integração do repositório em `tests/integration/quotes/prisma-quote-snapshot-repository.test.ts`: inserir duas vezes o mesmo `slot_at` mantém uma linha (`ON CONFLICT DO NOTHING`); `deleteOlderThan(now − 90d)` remove só os anteriores ao corte; `listSince` em ordem ascendente
- [ ] T184 [P] [US10] Teste de integração em `tests/integration/quotes/quote-history.test.ts`: cenário 1 (150 snapshots a cada 10 min nas últimas 25 h → `GET /v1/quotes/history` devolve no máximo 144 pontos com `slotAt` em minutos múltiplos de 10, ascendentes, com `buyPrice`/`sellPrice` em string); cenário 2 (slots faltando são omitidos, não interpolados); sem snapshots → `points: []`; o cache `quote:history:24h` é invalidado quando um novo snapshot é gravado; sem token → `401`
- [ ] T185 [P] [US10] Teste de integração dos jobs agendados em `tests/integration/quotes/quote-jobs.test.ts`: `registerQuoteSchedulers` cria `quote-snapshot` (`*/10 * * * *`, UTC) e `quote-purge` (`15 3 * * *`, `America/Sao_Paulo`) na fila `quotes`; chamar duas vezes não duplica (cenário de `--scale worker=2`); processar `record-quote-snapshot` com `FakeQuoteProvider` grava uma linha; processar `purge-old-quotes` remove snapshots com mais de 90 dias (US10 cenário 3); `purge-old-quotes` que falha na 1ª tentativa conclui na nova tentativa (backoff reduzido no teste)

### Implementação da User Story 10

- [ ] T186 [P] [US10] Implementar a função pura `floorToSlot(instant, slotMinutes = 10)` em `src/modules/quotes/domain/quote-slot.ts`
- [ ] T187 [P] [US10] Definir a porta `QuoteSnapshotRepository` (`insertIgnoringDuplicate(snapshot)`, `listSince(instant)`, `deleteOlderThan(cutoff) → Result<number, PersistenceFailure>`) e o tipo `QuoteSnapshot` (`slotAt` "múltiplo exato de 10 min; **UNIQUE**", `buyPrice` "`> 0`", `sellPrice` "`> 0`, `≥ buy_price_cents`", `quotedAt`) em `src/modules/quotes/application/quote-snapshot-repository.ts`
- [ ] T188 [US10] Estender a porta `QuoteCache` com `getHistory()`, `setHistory(points)` e `invalidateHistory()` em `src/modules/quotes/application/quote-cache.ts` e o fake em `tests/support/fakes/in-memory-quote-cache.ts`
- [ ] T189 [US10] Implementar o caso de uso `RecordQuoteSnapshot(scheduledAt)` (`QuoteProvider.fetchCurrent`; `insertIgnoringDuplicate` com `slotAt = floorToSlot(scheduledAt)`; `setCurrent`; `invalidateHistory`) em `src/modules/quotes/application/record-quote-snapshot.ts`
- [ ] T190 [P] [US10] Implementar o caso de uso `PurgeOldQuotes` (corte `clock.now() − 90 dias`; loga a quantidade removida) em `src/modules/quotes/application/purge-old-quotes.ts`
- [ ] T191 [US10] Implementar o caso de uso `GetQuoteHistory` (cache → repositório `listSince(now − 24h)` → `setHistory`) em `src/modules/quotes/application/get-quote-history.ts`
- [ ] T192 [P] [US10] Implementar `PrismaQuoteSnapshotRepository` (`createMany({ skipDuplicates: true })`, `findMany({ where: { slotAt: { gt } }, orderBy: { slotAt: 'asc' }, take: 144 })`, `deleteMany({ where: { slotAt: { lt: cutoff } } })`) em `src/modules/quotes/infrastructure/prisma-quote-snapshot-repository.ts`
- [ ] T193 [US10] Estender `RedisQuoteCache` com a chave `quote:history:24h` (lista serializada com preços em string, TTL de 10 min, `DEL` na invalidação) em `src/modules/quotes/infrastructure/redis-quote-cache.ts`
- [ ] T194 [US10] Implementar `registerQuoteSchedulers(queue)` (`upsertJobScheduler('quote-snapshot', { pattern: '*/10 * * * *', tz: 'UTC' }, { name: 'record-quote-snapshot', opts: { attempts: 3, backoff: { type: 'fixed', delay: 20000 } } })` e `upsertJobScheduler('quote-purge', { pattern: '15 3 * * *', tz: 'America/Sao_Paulo' }, { name: 'purge-old-quotes', opts: { attempts: 5, backoff: { type: 'exponential', delay: 60000 } } })`; falha final do expurgo → log `error`) e `createQuoteWorker` (fila `quotes`; `record-quote-snapshot` usa o instante agendado do job como `scheduledAt`; `err` → lança para nova tentativa; falha final → log `warn` e o slot fica vazio) em `src/modules/quotes/infrastructure/bullmq-quote-jobs.ts`
- [ ] T195 [US10] Acrescentar o schema `{ points: [{ slotAt, buyPrice, sellPrice }] }` em `src/modules/quotes/interface/http/quote-schemas.ts` e a rota autenticada `GET /v1/quotes/history` em `src/modules/quotes/interface/http/quote-routes.ts`
- [ ] T196 [US10] Ligar `PrismaQuoteSnapshotRepository` e `GetQuoteHistory` em `src/main/build-app.ts`, e `registerQuoteSchedulers` + `createQuoteWorker` (com `MercadoBitcoinQuoteProvider`, `RedisQuoteCache`, `RecordQuoteSnapshot`, `PurgeOldQuotes`) em `src/main/worker.ts`, incluindo o fechamento gracioso do worker de cotações

**Checkpoint**: todas as user stories estão funcionais e testadas de forma independente.

---

## Phase 13: Polish & Cross-Cutting Concerns

**Purpose**: contrato OpenAPI, invariantes transversais, segurança, containers e documentação

- [ ] T197 [P] Teste de contrato em `tests/integration/contract/openapi-contract.test.ts`: `GET /docs/json` contém exatamente `POST /v1/accounts`, `POST /v1/auth/login`, `POST /v1/deposits`, `GET /v1/balance`, `GET /v1/quotes/current`, `GET /v1/quotes/history`, `POST /v1/purchases`, `POST /v1/redemptions`, `GET /v1/investments`, `GET /v1/volume/daily`, `GET /v1/statement` e `GET /health`, cada uma com os status codes de contracts/http-api.md
- [ ] T198 [P] Teste de isolamento (SC-004, FR-008) em `tests/integration/security/account-isolation.test.ts`: duas contas com depósitos, compras e resgates; cada rota autenticada só devolve ou altera dados da conta do token
- [ ] T199 [P] Teste de operações recusadas (SC-005, FR-040) em `tests/integration/security/refused-operations.test.ts`: para cada recusa (saldo insuficiente, resgate acima do disponível, valor inválido, cotação indisponível) o snapshot de `accounts`, `investments` e `ledger_entries` fica idêntico e nenhum job é enfileirado
- [ ] T200 [P] Teste de invariantes financeiros (SC-002, SC-003) com `fast-check` em `tests/integration/investments/financial-invariants.test.ts`: sequências aleatórias de depósitos, compras e resgates via API, com cotações variando no fake → `balance = Σ DEPOSIT − Σ PURCHASE + Σ REDEMPTION` ao centavo e `Σ sats ativos = Σ sats PURCHASE − Σ sats REDEMPTION` ao satoshi
- [ ] T201 [P] Teste de rate limit e erros em `tests/integration/security/rate-limit.test.ts`, com `createTestApp({ rateLimit: { global: 120, auth: 10 } })`: 11ª chamada de `POST /v1/auth/login` no mesmo minuto e IP → `429 rate-limited` (problem+json com `Retry-After`); `GET /health` não é limitado; rota inexistente → `404 not-found` em problem+json; JSON malformado em `POST /v1/deposits` → `400 validation-failed`; nenhuma resposta de erro contém `stack`, SQL ou mensagem do Prisma
- [ ] T202 [P] Criar `Dockerfile` multi-stage (`deps` → `build` com `prisma generate` e `pnpm build` → `runtime` em `node:24-bookworm-slim`, só dependências de produção e Prisma Client gerado, `USER node`, `CMD ["node", "dist/main/api.js"]`) e `.dockerignore` (`node_modules`, `dist`, `.env`, `tests`, `specs`, `.git`)
- [ ] T203 Criar `docker-compose.yml` com `postgres:17` (healthcheck `pg_isready`), `redis:7` (healthcheck `redis-cli ping`), `mailpit` (UI em `8025`, healthcheck `/livez`), `migrate` (one-shot `prisma migrate deploy`), `api` (porta `3000`, healthcheck `GET /health`) e `worker` (`node dist/main/worker.js`, healthcheck `node dist/main/worker-healthcheck.js`); `api` e `worker` dependem de `migrate` com `condition: service_completed_successfully` e dos bancos com `service_healthy`; variáveis via `env_file: .env`
- [ ] T204 Criar `scripts/load-test.ts` (autocannon) que, contra o ambiente do `docker compose` com `RATE_LIMIT_GLOBAL_PER_MINUTE` elevado (ex.: `100000`), cria uma conta, autentica e roda 50 req/s por 60 s em `GET /v1/balance`, `GET /v1/quotes/current` e `POST /v1/deposits`; imprime p50/p95 por rota e termina com código ≠ 0 se algum p95 passar de 300 ms (meta interna do plan) ou de 2 s (SC-006)
- [ ] T205 [P] Reescrever `README.md`: visão geral, pré-requisitos (Docker, Node 24, pnpm 10), configuração do `.env`, `docker compose up -d --build`, URLs (API, `/docs`, mailpit), tabela de endpoints, comandos de qualidade e testes, decisões de precisão financeira (centavos/satoshis, arredondamentos) e os resultados do teste de carga (SC-006)
- [ ] T206 Rodar `pnpm format:check`, `pnpm lint` e `pnpm typecheck` (scripts de `package.json`) e corrigir todas as violações (inclusive `no-restricted-imports` por camada e `naming-convention`)
- [ ] T207 Rodar `pnpm test` (unit + integration, `vitest.config.ts`) e garantir 100% de aprovação
- [ ] T208 Executar a validação de `specs/001-bitcoin-investment-api/quickstart.md` (seções 2 a 4 com `docker compose`, e os itens de resiliência da seção 6) e registrar desvios encontrados

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: nenhuma dependência
- **Foundational (Phase 2)**: depende do Setup; **bloqueia todas as user stories**
- **User Stories (Phases 3–12)**: dependem da Foundational e, em alguns casos, de outras stories (abaixo)
- **Polish (Phase 13)**: depende de todas as stories desejadas

### User Story Dependencies

| Story | Depende de | Motivo |
|-------|-----------|--------|
| US1 Cadastro/login (P1) | Foundational | — (base de autenticação para todas as outras) |
| US2 Depósito (P1) | US1 | hook `authenticate` e contas |
| US3 Saldo (P1) | US1 (US2 para o cenário com depósitos) | autenticação; saldo vem de depósitos |
| US4 Cotação atual (P1) | US1 | autenticação |
| US5 Compra (P1) | US2, US4 | saldo via depósito; `GetCurrentQuote`; templates de e-mail do worker |
| US6 Posição (P2) | US4, US5 | entidade `Investment` e cotação |
| US7 Resgate (P2) | US5, US6 | `Investment`, sequence FIFO e o reader de posição usado nos testes |
| US8 Extrato (P2) | US2 (US5/US7 para o fluxo completo) | lê o ledger; o teste de fluxo completo usa compra e resgate |
| US9 Volume diário (P3) | US1 + Foundational (ledger) | testes usam fixtures do ledger; independe de US5/US7 |
| US10 Histórico (P3) | US4 | `QuoteProvider`, `QuoteCache` e worker (US2) |

Ordem sequencial recomendada: US1 → US2 → US3 → US4 → US5 → US6 → US7 → US8 → US9 → US10.

### Arquivos compartilhados (editar em sequência, nunca em paralelo)

- `src/main/build-app.ts`: T059, T081, T100, T110, T123, T138, T147, T161, T171, T178, T196
- `src/shared/application/financial-unit-of-work.ts`: T026, T131, T155
- `src/shared/infrastructure/prisma/prisma-financial-unit-of-work.ts`: T058, T133, T157
- `tests/support/fakes/in-memory-financial-unit-of-work.ts`: T031, T132, T156
- `src/modules/investments/interface/http/investment-{schemas,routes}.ts`: T136–T137, T146, T160, T177
- `src/modules/notifications/application/send-notification-email.ts`: T094, T135, T159
- `src/main/worker.ts`: T102, T196

### Within Each User Story

- Testes escritos primeiro e **falhando** (Red) → domínio → portas → casos de uso → adapters →
  rotas → ligação no composition root (Green) → refatoração com testes verdes
- Story concluída (checkpoint verde) antes de passar à próxima prioridade

### Parallel Opportunities

- Setup: T003–T008 em paralelo após T002
- Foundational: testes T009–T014 juntos; T015–T017 juntos e depois T018–T022; portas T023–T027;
  fakes T028–T031; infra T032–T038 e T041–T044; interface T045–T046 e T048–T051
- Em cada story, todas as tarefas de teste marcadas [P] podem ser escritas em paralelo, assim
  como portas, adapters e schemas marcados [P]
- Com mais de uma pessoa: após US5, US8, US9 e US10 podem seguir em paralelo com US6/US7, desde
  que as edições em `build-app.ts` sejam serializadas

---

## Parallel Example: User Story 5

```bash
# Testes da US5 juntos (devem falhar):
Task: "Teste unitário da regra de compra em tests/unit/modules/investments/domain/purchase.test.ts"
Task: "Teste unitário de PurchaseBitcoin em tests/unit/modules/investments/application/purchase-bitcoin.test.ts"
Task: "Teste unitário do template em tests/unit/modules/notifications/application/templates/purchase-confirmation.test.ts"
Task: "Teste de integração em tests/integration/investments/purchase.test.ts"
Task: "Teste de concorrência em tests/integration/investments/purchase-concurrency.test.ts"

# Depois, em paralelo:
Task: "Entidade Investment em src/modules/investments/domain/investment.ts"
Task: "Template purchaseConfirmation em src/modules/notifications/application/templates/purchase-confirmation.ts"
Task: "Schemas de compra em src/modules/investments/interface/http/investment-schemas.ts"
```

## Parallel Example: User Story 7

```bash
# Testes da US7 juntos:
Task: "planRedemption em tests/unit/modules/investments/domain/redemption.test.ts"
Task: "Propriedades em tests/unit/modules/investments/domain/redemption.property.test.ts"
Task: "RedeemBitcoin em tests/unit/modules/investments/application/redeem-bitcoin.test.ts"
Task: "Integração em tests/integration/investments/redemption.test.ts"
Task: "Concorrência em tests/integration/investments/redemption-concurrency.test.ts"
```

## Parallel Example: User Story 10

```bash
Task: "floorToSlot em src/modules/quotes/domain/quote-slot.ts"
Task: "Porta QuoteSnapshotRepository em src/modules/quotes/application/quote-snapshot-repository.ts"
Task: "PurgeOldQuotes em src/modules/quotes/application/purge-old-quotes.ts"
Task: "PrismaQuoteSnapshotRepository em src/modules/quotes/infrastructure/prisma-quote-snapshot-repository.ts"
```

---

## Implementation Strategy

### MVP First

1. Phase 1 (Setup) + Phase 2 (Foundational)
2. Phase 3 (US1): **primeiro incremento demonstrável**: cadastro, login e rotas protegidas
3. Phases 4–7 (US2–US5): **MVP do produto**, todas as stories P1: depositar, ver saldo, ver cotação e comprar
4. **PARAR e VALIDAR**: `pnpm test` verde + quickstart seção 3 até a compra

### Incremental Delivery

1. Foundation → US1 → validar → demo
2. US2 + US3 → validar (depósito e saldo, e-mail no mailpit)
3. US4 + US5 → validar (compra com cotação real) → **MVP**
4. US6 + US7 → validar (posição e resgate FIFO com reinvestimento)
5. US8 → validar (extrato)
6. US9 + US10 → validar (volume e histórico; worker com agendamentos)
7. Polish → Docker, contrato, invariantes, README, quickstart completo

### Parallel Team Strategy

1. O time conclui Setup + Foundational + US1 juntos
2. Depois: dev A faz US2 → US3 → US5; dev B faz US4 → US10; após US5, dev A segue em US6 → US7 e
   dev B em US8 → US9
3. Edições em arquivos compartilhados (seção "Arquivos compartilhados") são serializadas

---

## Notes

- [P] = arquivos diferentes, sem dependência de tarefa incompleta
- [USn] liga a tarefa à user story para rastreabilidade
- Verificar que os testes falham antes de implementar (Princípio IV)
- Commit após cada tarefa ou grupo lógico; nunca integrar com testes falhando
- Evitar: `number` para dinheiro/BTC, exceções cruzando camadas, regra de negócio em rotas ou repositórios
- Porta `IdGenerator` (T025): UUID v7 com ids determinísticos nos testes (justificada no plan.md)
