# Research: API de Investimento em Bitcoins

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-10-27

Todas as entradas de Technical Context foram resolvidas; não há `NEEDS CLARIFICATION`
pendente. A stack foi definida pelo usuário; esta pesquisa registra as decisões de como
aplicá-la e as alternativas rejeitadas.

---

## R1. Runtime e linguagem

- **Decision**: Node.js 24 LTS, TypeScript 5.x com `strict`, `noUncheckedIndexedAccess`,
  `exactOptionalPropertyTypes`; módulos ESM; pnpm como gerenciador.
- **Rationale**: 24 é a linha LTS em manutenção ativa (instalada localmente: v24.21.0);
  `bigint` nativo cobre toda a aritmética financeira.
- **Alternatives**: Node 22 (LTS em fim de ciclo mais próximo); Node 26 (LTS recém-promovido,
  menor maturidade do ecossistema).

## R2. Validação na interface com Zod + Fastify

- **Decision**: `fastify-type-provider-zod` com `validatorCompiler`/`serializerCompiler` e
  `jsonSchemaTransform` no `@fastify/swagger`. Schemas Zod ficam em
  `modules/*/interface/http/` e `shared/interface/http/schemas/`; tipos de request/response são
  inferidos (`z.infer`), sem interfaces manuais.
- **Rationale**: uma única fonte para validação, tipos e OpenAPI.
- **Regras de formato**:
  - Reais: string `^(0|[1-9]\d{0,14})(\.\d{1,2})?$` e `!= 0` (refine). Sem sinal, sem
    expoente, sem separador de milhar; até 15 dígitos inteiros (limite técnico do `BIGINT`).
  - Datas do extrato: `YYYY-MM-DD` (`z.iso.date()`).
  - E-mail: `z.email()` + `trim().toLowerCase()`; nome `trim().min(1).max(120)`; senha
    `min(8).max(128)`.
- **Alternatives**: TypeBox (outra fonte de tipos, fora da stack definida); validação manual.

## R3. Conversão decimal → inteiro sem float

- **Decision**: parsing por string em `Money.fromDecimalString` /
  `BitcoinAmount.fromDecimalString` (`split('.')`, pad à direita, `BigInt(...)`). Saída por
  formatação inversa (`toDecimalString`): reais com 2 casas, BTC com 8 casas. A API nunca
  serializa `bigint` diretamente; presenters convertem para string.
- **Rationale**: elimina perda de precisão (FR-037, FR-041) sem biblioteca decimal.
- **Alternatives**: decimal.js/big.js (dependência desnecessária com inteiros);
  `Number`/`parseFloat` (proibido pela Constitution).

## R4. Arredondamentos financeiros

- **Decision**: funções puras `divideFloor(a, b)` e `divideCeil(a, b)` para `bigint`
  positivos em `shared/domain/integer-math.ts`; fórmulas em
  [data-model.md › Regras financeiras](./data-model.md#regras-financeiras).
- **Variação percentual**: calculada em centésimos de ponto percentual:
  `bp = trunc((buyNow − purchasePrice) × 10000 / purchasePrice)` (truncamento em direção a
  zero), exibida como string com 2 casas e sinal (`"-1.00"`, `"10.00"`).
- **Rationale**: determinístico, testável e coerente com a spec (FR-025, FR-026, FR-037).
- **Alternatives**: arredondamento bancário (sem requisito que o justifique).

## R5. Persistência e concorrência

- **Decision**: Prisma com `$transaction` interativo; o lock da conta é feito com
  `$queryRaw\`SELECT ... FROM accounts WHERE id = $1 FOR UPDATE\`` no início de depósito,
  compra e resgate. Isolamento `READ COMMITTED` (padrão) é suficiente porque toda escrita
  financeira de uma conta passa pelo lock da sua linha. Investimentos ativos são lidos
  dentro da transação após o lock.
- **Rationale**: Prisma não expõe `FOR UPDATE` no query builder; raw SQL parametrizado fica
  restrito ao adapter. Lock pessimista é simples e cumpre FR-013/FR-020/FR-027.
- **Erros**: `P2002` (unique) → `EmailAlreadyRegistered` ou snapshot duplicado (ignorado);
  demais erros Prisma → `PersistenceFailure` (500).
- **Alternatives**: `SERIALIZABLE` com retry (mais complexo); lock otimista por versão
  (retries no cliente).

## R6. Ordem FIFO e herança de posição

- **Decision**: coluna `fifo_sequence BIGINT` em `investments`, gerada por sequence do Postgres
  na compra e **copiada** no reinvestimento. Liquidação ordena por `fifo_sequence ASC`.
  Índice único parcial `(account_id, fifo_sequence) WHERE status = 'ACTIVE'` garante uma única
  posição ativa por slot.
- **Rationale**: atende FR-029 (herda data e posição) sem depender de desempate por
  timestamp.
- **Alternatives**: ordenar por `purchased_at, id` (o `id` novo do reinvestimento quebraria o
  desempate em compras do mesmo milissegundo).

## R7. Cotação: Mercado Bitcoin

- **Decision**: adapter `MercadoBitcoinQuoteProvider` (porta `QuoteProvider`) consulta
  `GET https://api.mercadobitcoin.net/api/v4/tickers?symbols=BTC-BRL` com `fetch` nativo e
  `AbortSignal.timeout(2000)`. Formato observado em 2026-12-02 (array, um item por par):
  `[{"pair":"BTC-BRL","buy":"333131.00000000","sell":"334037.00000000","date":1796262514,...}]`.
  O adapter seleciona o item com `pair === "BTC-BRL"`.
  - cotação de **venda** (plataforma vende; cliente compra) = `sell`
  - cotação de **compra** (plataforma compra; cliente resgata) = `buy`
  - instante = `date` (unix seconds) → `Date` UTC
  - preços: string com 8 casas → centavos por truncamento (`"432868.12999999"` →
    `43286812n`), sem float
  - resposta inválida (par `BTC-BRL` ausente, campo ausente, preço ≤ 0, `buy > sell`),
    status ≠ 2xx, timeout ou erro de rede → `QuoteUnavailable`
- O `fetch` é injetado no adapter (testes usam um fake), sem mock global.
- **Alternatives**: API v3 (`https://www.mercadobitcoin.net/api/BTC/ticker/`, formato
  `{"ticker":{...}}`) — descartada em 2026-12-02: o host `www` passou a responder 403
  (Cloudflare) / timeout a clientes programáticos; cliente HTTP dedicado (desnecessário).

## R8. Cotação atual com idade ≤ 60 s (FR-018)

- **Decision**: `GetCurrentQuote` usa a porta `QuoteCache` (Redis, chave `quote:current`, JSON
  com preços em string e `fetchedAt`).
  1. Se `now − fetchedAt ≤ 60 s` → usa.
  2. Senão, tenta `SET quote:refresh:lock <id> NX PX 3000`.
     - Conseguiu: busca na fonte, grava no cache (TTL 120 s), libera o lock.
     - Não conseguiu: aguarda até 2,5 s (poll de 100 ms) por cache com `fetchedAt` novo.
       Se não aparecer em 2,5 s → `QuoteUnavailable`, sem buscar na fonte (garante no
       máximo uma busca por janela).
  3. Fonte falhou e nenhum cache com ≤ 60 s → `QuoteUnavailable`.
  - Dentro de cada processo, uma promise compartilhada (single-flight) evita refresh
    duplicado.
- O mesmo use case alimenta consulta de cotação, compra, resgate e posição. A cotação lida
  é passada à transação; a operação registra exatamente o preço usado.
- **Rationale**: uma busca por janela de 60 s no cluster inteiro; sem estado em memória entre
  réplicas.
- **Alternatives**: Redlock (overkill para um único Redis); buscar sempre na fonte (latência
  e rate limit da fonte).

## R9. Snapshot a cada 10 minutos e expurgo

- **Decision**: no worker, BullMQ `upsertJobScheduler` com padrões
  `*/10 * * * *` (snapshot) e `15 3 * * *` em `America/Sao_Paulo` (expurgo diário às 03:15).
  O snapshot calcula `slotAt = floor(now, 10 min)` (UTC) e insere com
  `ON CONFLICT (slot_at) DO NOTHING` (Prisma `createMany({ skipDuplicates: true })`). Após
  inserir, invalida a chave `quote:history:24h`. Também atualiza `quote:current`.
- Expurgo: `DELETE FROM quote_snapshots WHERE slot_at < now() - interval '90 days'`.
- **Rationale**: o scheduler do BullMQ é único por chave em todo o cluster; a constraint em
  `slot_at` garante idempotência mesmo com retry ou réplicas (FR-015, FR-017, SC-007, SC-008).
- **Alternatives**: node-cron por processo (duplica com réplicas); `pg_cron` (exige extensão
  no banco).

## R10. Histórico de 24 h

- **Decision**: `GET /v1/quotes/history` lê `slot_at > now − 24h` ordenado ascendente
  (máx. 144 pontos), com cache Redis `quote:history:24h` (TTL 10 min, invalidado a cada
  snapshot). Slots ausentes são omitidos.
- **Alternatives**: interpolar pontos ausentes (proibido pela spec).

## R11. E-mail assíncrono

- **Decision**: porta `NotificationQueue` (BullMQ, fila `notifications`) e porta `EmailSender`
  com dois adapters: `BrevoEmailSender` (`POST https://api.brevo.com/v3/smtp/email`, header
  `api-key`) e `SmtpEmailSender` (nodemailer → mailpit). Seleção por `EMAIL_PROVIDER=brevo|smtp`.
  - O use case enfileira **depois** do commit e somente em sucesso; falha ao enfileirar é
    logada e não altera a resposta (FR-039, FR-040).
  - Job: `attempts: 8`, backoff exponencial a partir de 30 s; `jobId` =
    `<name>-<operationId>` (deduplicação; o BullMQ rejeita `:` em ids customizados); falhas finais ficam no conjunto de falhas do BullMQ (`removeOnFail: false`)
    e são logadas com nível `error`.
- **Trade-off aceito**: uma queda entre o commit e o enfileiramento perde o e-mail. Um outbox
  transacional resolveria, mas adiciona tabela e relay; a spec tolera (SC-009 é 95%) e a
  Constitution pede simplicidade. Revisitar se SC-009 não for atingido.
- **Alternatives**: envio síncrono (viola FR-039/SC-006); outbox (adiado, ver acima).

## R12. Autenticação e senhas

- **Decision**:
  - `argon2id` (pacote `argon2`, parâmetros padrão OWASP: m=19 MiB, t=2, p=1).
  - `@fastify/jwt` HS256, `expiresIn: 1h`, `sub = accountId`, segredo `JWT_SECRET` (≥ 32
    caracteres, validado no boot).
  - Hook `authenticate` verifica a assinatura e confirma que a conta existe; caso contrário →
    `Unauthenticated`.
  - Login com e-mail inexistente executa `argon2.verify` contra um hash fixo (dummy) para
    igualar tempo e resposta (FR-006, SC-010).
- **Alternatives**: bcrypt (argon2id é a recomendação atual); refresh tokens (fora de escopo).

## R13. Segurança HTTP e rate limit

- **Decision**: `@fastify/helmet` padrão; `@fastify/cors` com origens de `CORS_ORIGINS`
  (padrão vazio = bloqueado); `@fastify/rate-limit` com store Redis: global 120 req/min por
  IP; `POST /v1/accounts` e `POST /v1/auth/login` 10 req/min por IP (padrões de
  `RATE_LIMIT_GLOBAL_PER_MINUTE` e `RATE_LIMIT_AUTH_PER_MINUTE`). Excedente → 429
  problem+json com `Retry-After`.
- **Alternatives**: rate limit em memória (não funciona com réplicas).

## R14. Erros e problem+json

- **Decision**: cada erro de domínio/aplicação é um objeto `{ kind: 'InsufficientBalance', ... }`
  em uma união discriminada. `shared/interface/http/problem-details.ts` faz o `switch`
  exaustivo `kind → { status, type, title }` (checado em tempo de compilação com `never`).
  Erros de validação Zod e o `setErrorHandler` do Fastify passam pelo mesmo mapeador; falhas
  de formato no campo `amount` viram `InvalidAmount` e nos campos `from`/`to` viram
  `InvalidDateRange` (ambos 400), para que FR-038 tenha um único erro por situação,
  independentemente da camada que o detectou. Demais erros do Fastify com `statusCode`
  entre 400 e 499 (JSON malformado, 413, 415) mantêm o status (400 → `validation-failed`;
  demais com `type: "about:blank"` e `title` igual à frase HTTP do status (ex.: "Unsupported Media Type"));
  `setNotFoundHandler` responde `404 not-found`; só erros sem status ou ≥ 500 viram
  `internal-error`. Corpo:
  `type`, `title`, `status`, `detail`, `instance`, `requestId` e, em validação, `errors[]`.
  Nunca stack trace. Tabela em [contracts/http-api.md](./contracts/http-api.md#erros).
- **Alternatives**: exceções HTTP lançadas nos handlers (viola o Princípio III).

## R15. Logs

- **Decision**: logger pino nativo do Fastify; `genReqId` usa `x-request-id` recebido (se
  válido) ou UUID; o `requestId` vai no payload do job e o worker cria `logger.child({
  requestId, jobId })`. `redact`: `req.headers.authorization`, `*.password`, `*.token`,
  `*.accessToken`, `*.passwordHash`. Nível por `LOG_LEVEL`.

## R16. Datas e fuso

- **Decision**: tudo armazenado em `timestamptz` UTC. Limites de dia (extrato e volume) são
  calculados em `America/Sao_Paulo` com `@date-fns/tz` (`TZDate`) e convertidos para intervalos
  UTC meio-abertos `[início, fim)`. A data "hoje" vem da porta `Clock`.
- **Rationale**: correto mesmo se o Brasil voltar a ter horário de verão.
- **Alternatives**: offset fixo −03:00 (frágil); Temporal (não disponível por padrão no Node 24).

## R17. Testes

- **Decision**: Vitest com dois projetos.
  - `unit`: sem I/O; fakes em memória para todas as portas; `Clock` fixo.
  - `integration`: `globalSetup` sobe `@testcontainers/postgresql` e `@testcontainers/redis`,
    roda `prisma migrate deploy`, monta a app pela composition root com `QuoteProvider` fake e
    `NotificationQueue` espiã; cada teste limpa as tabelas (`TRUNCATE ... CASCADE`) e o Redis
    (`FLUSHDB`).
- Testes obrigatórios citados no Plan: mapeamento `ticker.sell`/`ticker.buy`, regra de 60 s,
  concorrência (`Promise.all` de compras/resgates), isolamento entre contas, operações
  recusadas sem efeito e sem e-mail, nunca vender mais sats do que o cliente possui
  (teste baseado em propriedades com `fast-check`).
- **Alternatives**: Jest (mais lento com ESM/TS); banco em memória (diverge do Postgres em
  locks).

## R18. Padronização de código

- **Decision**: ESLint flat config com `typescript-eslint` (type-checked),
  `@typescript-eslint/naming-convention`:
  - classes, interfaces, tipos e enums: `PascalCase`
  - funções e métodos: `camelCase` (verbos, revisados em code review)
  - variáveis booleanas: prefixo `is|has|should|can|was`
  - nomes de arquivo: `eslint-plugin-check-file` em `KEBAB_CASE`
  - `no-restricted-imports` por camada (domínio não importa `fastify`, `zod`, `@prisma/*`,
    `ioredis`, `bullmq`; `application` não importa `infrastructure`/`interface`)
  - Prettier para formatação. Scripts: `lint`, `format:check`, `typecheck` (`tsc --noEmit`),
    `test:unit`, `test:integration`, `test`.

## R19. Containers

- **Decision**: Dockerfile multi-stage (`deps` → `build` → `runtime` com
  `node:24-bookworm-slim`, apenas dependências de produção e Prisma Client gerado, usuário
  `node`). docker-compose:
  - `migrate` (one-shot, `prisma migrate deploy`); `api` e `worker` dependem dele com
    `condition: service_completed_successfully`
  - healthchecks: postgres `pg_isready`, redis `redis-cli ping`, api `GET /health`,
    worker via `worker-healthcheck.js` (heartbeat em arquivo atualizado a cada 15 s,
    saudável se < 60 s), mailpit `/livez`
  - mailpit UI em `http://localhost:8025`
- **Graceful shutdown**: `SIGTERM`/`SIGINT` → API: `fastify.close()` (para de aceitar,
  drena requisições), fecha Prisma e Redis; worker: `worker.close()` (termina jobs em
  andamento), fecha conexões.

## R20. Endpoints de saúde e documentação

- **Decision**: `GET /health` (verifica Postgres e Redis; 200/503), fora da autenticação e do
  rate limit. Swagger UI em `/docs`, OpenAPI JSON em `/docs/json`, gerados dos schemas Zod.
  Um teste de contrato verifica que todas as rotas de [http-api.md](./contracts/http-api.md)
  aparecem no OpenAPI gerado.
