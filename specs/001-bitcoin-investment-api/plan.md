# Implementation Plan: API de Investimento em Bitcoins

**Branch**: `001-bitcoin-investment-api` (feature dir; trabalho atual em `main`) | **Date**: 2026-10-27 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-bitcoin-investment-api/spec.md`

## Summary

API REST para cadastro/login (JWT), depósito simulado em reais, compra e resgate de BTC com
liquidação FIFO e reinvestimento de residual, posição, extrato, volume diário, cotação atual e
histórico de 24 h. Implementação em Node.js + TypeScript (strict) + Fastify, PostgreSQL via
Prisma, Redis (cache de cotação, rate limit, filas BullMQ) e um processo worker separado para
e-mails e jobs agendados (snapshot de cotação a cada 10 min e expurgo diário). Todo valor
financeiro é inteiro (`bigint`): centavos para reais e satoshis para BTC. Arquitetura em
camadas por módulo, com `Result<T, E>` nos casos de uso e um único mapeador de erros para
`application/problem+json` (RFC 9457). Decisões detalhadas em [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.x (`strict`, `noUncheckedIndexedAccess`) em Node.js 24 LTS

**Primary Dependencies**: Fastify 5, fastify-type-provider-zod + Zod 4, @fastify/jwt (HS256, token com
validade de 1 h, sem refresh),
@fastify/helmet, @fastify/cors, @fastify/rate-limit, @fastify/swagger + @fastify/swagger-ui,
Prisma ORM + Prisma Migrate, ioredis, BullMQ, pino, argon2, nodemailer (SMTP/mailpit),
@date-fns/tz + date-fns (fuso America/Sao_Paulo), uuid (UUID v7; o Node 24 não tem gerador
v7 nativo)

**Storage**: PostgreSQL 17 (dados financeiros, `BIGINT` para centavos/satoshis, timestamps
`timestamptz` em UTC); Redis 7 (cotação atual, histórico 24 h, rate limit, filas)

**Testing**: Vitest (projetos `unit` e `integration`); Testcontainers (PostgreSQL e Redis reais)
para integração/contrato via `fastify.inject`; fakes das portas nos unitários; autocannon para o teste de carga (SC-006)

**Target Platform**: Linux, containers Docker (imagem multi-stage, usuário não-root);
docker compose com api, worker, postgres, redis e mailpit

**Project Type**: web-service (API REST) + worker de background, em um único projeto/pacote

**Performance Goals**: SC-006 — 95% das operações ≤ 2 s; meta interna p95 ≤ 300 ms com cotação
em cache; ≥ 50 req/s por réplica da API

**Constraints**: nenhum `number` de ponto flutuante para dinheiro/BTC; saldo nunca negativo
sob concorrência (lock de linha); cotação atual com idade ≤ 60 s; e-mail fora da transação;
API stateless; sem CQRS, event sourcing ou microsserviços

**Scale/Scope**: ~10 mil contas, ~100 mil movimentações/ano; 10 user stories, 41 FRs,
~12 endpoints, 3 jobs (e-mail, snapshot, expurgo)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Princípio | Avaliação | Status |
|---|-----------|-----------|--------|
| I | Arquitetura em Camadas | Camadas `domain` / `application` (use cases + ports) / `interface` (HTTP) / `infrastructure` por módulo. Domínio sem imports de libs. Composição manual só em `src/main/` (api e worker). Regra verificada por lint (`no-restricted-imports` por camada). | ✅ |
| II | Lógica de Negócio Isolada | Regras de compra, FIFO, reinvestimento, arredondamento, variação, intervalo de datas e validação de unicidade vivem no domínio/casos de uso. Zod valida apenas formato na interface. Repositórios não decidem nada. | ✅ |
| III | Erro como Valor | `Result<T, E>` próprio; use cases retornam erros tipados (catálogo cobre FR-038). Adapters Prisma/Redis/HTTP capturam exceções e devolvem `Result`. Um único `problem-details` mapper na interface, sem stack trace. | ✅ |
| IV | Desenvolvimento Guiado por Testes | Vitest com Red → Green → Refactor; unitários de value objects, regras e use cases com fakes; integração/contrato com Testcontainers cobrindo todos os Acceptance Scenarios; testes específicos de concorrência, isolamento e operações recusadas. Tarefas de teste obrigatórias em `tasks.md`. | ✅ |
| V | Simplicidade | Um único pacote, dois entry points (api, worker). Sem container de DI, sem CQRS/event sourcing/microsserviços, sem paginação. Cache restrito a cotação. Componentes extras (Redis, BullMQ, worker) justificados em Complexity Tracking. | ✅ (com justificativas) |
| VI | Agnosticismo Tecnológico | Tecnologias definidas somente neste Plan. Domínio/aplicação dependem de portas (`QuoteProvider`, `QuoteCache`, `EmailSender`, `NotificationQueue`, `PasswordHasher`, `TokenIssuer`, `FinancialUnitOfWork`, `Clock` (`now`/`today`/`startOfDay` em America/Sao_Paulo), `IdGenerator` (UUID v7, determinístico nos testes)). Troca de Mercado Bitcoin v3 → v4 ou Brevo → SMTP não toca o domínio. | ✅ |

Engineering Standards: SOLID e separação de responsabilidades via portas; semântica HTTP e
problem+json em [contracts/http-api.md](./contracts/http-api.md); segurança (argon2id, segredos
via env, redaction de logs, rate limit); precisão financeira exata (centavos/satoshis `bigint`);
padronização automatizada (ESLint `naming-convention` + Prettier + `typecheck`).

**Resultado do gate (pré-pesquisa)**: PASS. **Re-check pós-design (Phase 1)**: PASS — o design
de [data-model.md](./data-model.md) e dos contratos não introduziu dependências do domínio em
libs, nem lógica de negócio em adapters; a única estrutura transversal nova
(`FinancialUnitOfWork`) é uma porta da aplicação.

## Project Structure

### Documentation (this feature)

```text
specs/001-bitcoin-investment-api/
├── plan.md              # Este arquivo
├── research.md          # Phase 0: decisões técnicas
├── data-model.md        # Phase 1: entidades, regras financeiras, estados
├── quickstart.md        # Phase 1: guia de validação end-to-end
├── contracts/
│   ├── http-api.md      # Endpoints, schemas, problem types
│   └── jobs.md          # Filas, payloads e jobs agendados
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
src/
├── shared/
│   ├── domain/
│   │   ├── result.ts                  # Result<T, E>, ok(), err()
│   │   ├── money.ts                   # Money (centavos, bigint)
│   │   ├── bitcoin-amount.ts          # BitcoinAmount (satoshis, bigint)
│   │   ├── integer-math.ts            # divideFloor / divideCeil em bigint
│   │   └── quote.ts                   # Quote (buyPrice, sellPrice, quotedAt)
│   ├── application/
│   │   ├── clock.ts                   # porta Clock
│   │   └── financial-unit-of-work.ts  # porta transacional (lock de conta + repos)
│   ├── infrastructure/
│   │   ├── config/env.ts              # leitura e validação Zod das variáveis
│   │   ├── logger/logger.ts           # pino + redaction
│   │   ├── prisma/                    # client, unit of work, mapeamento de erros
│   │   └── redis/                     # conexão ioredis compartilhada
│   └── interface/http/
│       ├── problem-details.ts         # mapeador único erro → status + problem+json
│       ├── authenticate.ts            # hook JWT + verificação de conta existente
│       └── schemas/                   # money-string, btc-string, date-param (Zod)
├── modules/
│   ├── accounts/                      # cadastro, login
│   │   ├── domain/  application/  infrastructure/  interface/http/
│   ├── wallet/                        # depósito, saldo
│   ├── investments/                   # compra, resgate (FIFO), posição, volume diário
│   ├── quotes/                        # cotação atual, histórico, snapshot, expurgo
│   ├── statement/                     # extrato, intervalo de datas
│   └── notifications/                 # fila e envio de e-mails
└── main/
    ├── api.ts                         # composition root da API + graceful shutdown
    ├── worker.ts                      # composition root do worker + graceful shutdown
    └── worker-healthcheck.ts          # verifica heartbeat do worker

prisma/
├── schema.prisma
└── migrations/

tests/
├── unit/                              # espelha src/ (domínio e use cases com fakes)
├── integration/                       # HTTP via fastify.inject + Testcontainers
│   └── <module>/*.test.ts
└── support/                           # setup de containers, fakes, builders, fixtures

Dockerfile
docker-compose.yml
.env.example
eslint.config.js
vitest.config.ts
README.md
```

Cada módulo segue a mesma forma: `domain/` (entidades, regras puras, erros), `application/`
(use cases, portas), `infrastructure/` (adapters Prisma/Redis/HTTP/BullMQ) e
`interface/http/` (rotas e schemas Zod). Imports permitidos: `interface → application →
domain`; `infrastructure → application/domain`; `main → todos`.

**Structure Decision**: projeto único (API + worker no mesmo pacote, dois entry points em
`src/main/`), organizado por camada dentro de cada módulo de negócio. Testes em `tests/`
separados por tipo, espelhando `src/`.

## Complexity Tracking

| Componente | Requisitos atendidos | Alternativa mais simples rejeitada porque |
|------------|---------------------|-------------------------------------------|
| **Redis** | FR-018 (cotação ≤ 60 s compartilhada entre réplicas + lock anti-thundering-herd); SC-006 (cotação em cache evita chamada externa por requisição); rate limit distribuído (Engineering Standards › Segurança); backend do BullMQ | Cache em memória por processo não é compartilhado entre réplicas (cada uma bateria na fonte e teria idade de cotação diferente) e o rate limit em memória é contornável com várias réplicas. PostgreSQL como cache adicionaria carga e latência ao banco transacional. |
| **BullMQ** | FR-039 (e-mail assíncrono que não desfaz a operação); SC-009 (95% em até 5 min com retries e backoff exponencial); FR-015/SC-007 (job repetível alinhado ao relógio); FR-017/SC-008 (expurgo diário) | Envio síncrono acopla a latência e falhas do provedor à operação financeira (viola FR-039 e SC-006). `setTimeout`/`setInterval` em processo perde jobs em restart, duplica com várias réplicas e não tem retry nem fila de falhas. |
| **Processo worker** | FR-015, FR-017, FR-039, SC-006, SC-007, SC-009 | Rodar jobs dentro da API faria cada réplica disputar os agendamentos e misturaria carga de background com latência de requisição. Separar permite escalar API e worker de forma independente, sem estado compartilhado em memória. |
| **Porta `FinancialUnitOfWork`** (atravessa wallet, investments e statement) | FR-013, FR-020, FR-027, FR-040 (atomicidade e lock da conta) | Transações independentes por módulo não garantem atomicidade entre débito, investimento e extrato; uma porta única é a forma mínima de manter o domínio livre do Prisma. |
