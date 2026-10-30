# Implementation Plan: Frontend Web do Cliente — Plataforma de Investimento em Bitcoins

**Branch**: `002-frontend-web` (diretório de spec; trabalho atual em `frontend/planejamento`) | **Date**: 2026-10-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-frontend-web/spec.md`

## Summary

Cliente web (SPA) com as 9 telas da spec (Login, Cadastro, Dashboard, Depósito, Compra, Venda,
Posição, Extrato, Mercado) consumindo exclusivamente a API da feature 001 pelos contratos de
[http-api.md](../001-bitcoin-investment-api/contracts/http-api.md), **sem alterar o backend**.
Projeto independente em `web/` (React 19.3, TypeScript 6.0 strict, Vite 8, Tailwind 4.3, React
Aria Components, TanStack Router 1.x e Query 5, Zustand 5 só para sessão, React Hook Form 7 +
Zod 4, Recharts 3), organizado em camadas `domain` / `application` / `infrastructure` /
`interface` / `main` com portas que devolvem `Result<T, ApiError>`. Valores financeiros em
`bigint` (centavos e satoshis) com parser pt-BR próprio e formatação via `Intl`. Cotação
atualizada a cada 60 s com estado `current | stale | unavailable` governando prévia e
confirmação; sessão em `sessionStorage` com timer de expiração exato, 401 e logout propagado
entre abas. Testes em quatro níveis (unit, component em Browser Mode + MSW, E2E Playwright +
MSW + axe atrás do nginx real, smoke contra o compose real), com as fixtures do MSW validadas
contra uma cópia do OpenAPI da 001 mantida em sincronia por CI. Entrega via Dockerfile
multi-stage com nginx não-root (SPA fallback, cache, CSP, proxy `/v1`) como novo serviço `web`
no compose da raiz, que deixa de publicar a porta da API. Decisões e alternativas em
[research.md](./research.md); o rate limit por IP atrás do proxy foi investigado no código da
001 e a correção do `trustProxy` é pré-requisito do smoke e da entrega no compose, a ser feita
antes pelo fluxo de bugfix da 001 (research.md §15).

## Technical Context

**Language/Version**: TypeScript 6.0 (`strict`, `noUncheckedIndexedAccess`,
`exactOptionalPropertyTypes`, `verbatimModuleSyntax`, target ES2024) em Node.js 24 LTS (build e
testes); runtime no navegador (evergreen: Chrome, Edge, Firefox, Safari 17+). TS 7 excluído
(typescript-eslint suporta `< 6.1`).

**Primary Dependencies**: React 19.3 + react-dom 19.3; Vite 8 + @vitejs/plugin-react 6; Tailwind
CSS 4.3 (@tailwindcss/vite, `@theme`); react-aria-components 1.x; @tanstack/react-router 1.x;
@tanstack/react-query 5; zustand 5; react-hook-form 7 + zod 4 + @hookform/resolvers; recharts 3.
Sem biblioteca de datas, i18n ou decimal.

**Storage**: `sessionStorage` (sessão: token + expiresAt, por aba); cache em memória do TanStack
Query (dados da API, limpo ao sair). Nenhuma persistência de dados financeiros no dispositivo.

**Testing**: Vitest 5 (projetos `unit` em Node, `component` em Browser Mode com
`@vitest/browser-playwright`, `build` para o orçamento do bundle), Testing Library, MSW 3
(`setupWorker` nos testes de componente; `@msw/playwright` 0.7.0 no E2E), Playwright 1.64 +
@axe-core/playwright (E2E atrás do nginx do compose, acessibilidade, SC-008, CSP; smoke contra
o compose completo), `@apidevtools/swagger-parser` + `ajv` 8 para validar as fixtures do MSW
contra a cópia do OpenAPI da 001 (`web/tests/contract/openapi-001.json`, sincronizada por
`pnpm contract:sync`), fast-check (propriedades do parser/formatador).

**Target Platform**: navegadores modernos em 360 px a desktop; servido por nginx não-root em
container (compose) e por Vite em dev.

**Project Type**: web-client (SPA) em `web/`, consumindo a API da 001 que fica na raiz.

**Performance Goals**: SC-008 — cabeçalho com saldo + primeiro bloco/formulário em ≤ 2 s no
perfil de rede **150 ms RTT / 1,6 Mbps ↓ / 750 kbps ↑**, medido contra o nginx do compose
(build de produção); orçamento do chunk inicial ≤ 220 kB gzip (Recharts e telas em chunks
lazy) **verificado por teste automatizado** sobre o build (`pnpm test:budget`); SC-010 — ≥ 9
atualizações de cotação em 10 min.

**Constraints**: nenhum `number` para dinheiro/BTC (bigint); valores exibidos = devolvidos pela
API; sem atualização otimista e sem reenvio de operações financeiras; cotação atualizada a
cada 60 s, com horário da cotação sempre visível; WCAG 2.2 AA; sem rolagem horizontal ≥ 360 px;
token nunca em URL/log/mensagem; nenhuma violação de CSP tolerada em E2E/smoke; sem
SSR/PWA/service worker em produção; **zero alterações no backend**.

**Scale/Scope**: 9 telas, 64 FRs, 11 SCs, os **11 endpoints de negócio da 001** consumidos
(todos exceto `GET /health` e `/docs*`), 16 tipos de `ApiError`, ~5 formulários, 1 gráfico
(em 2 telas), 5 suítes de teste (unit, component, budget, e2e, smoke).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| # | Princípio | Avaliação (regra geral + "Aplicação ao cliente web") | Status |
|---|-----------|------------------------------------------------------|--------|
| I | Arquitetura em Camadas | `web/src/{domain,application,infrastructure,interface,main}`. Domínio sem imports de pacotes; aplicação define portas (`AuthGateway`, `WalletGateway`, `QuoteGateway`, `InvestmentGateway`, `StatementGateway`, `SessionStorage`, `SessionBroadcast`) e depende só do domínio; implementações em `infrastructure/`; composição exclusiva em `main/`. **Cliente web**: acesso à API isolado atrás das portas; telas e componentes só veem portas via hooks de query e nunca URLs, headers ou problem+json (`interface/` proibida de importar `infrastructure/` e de usar `fetch`, por lint). | ✅ |
| II | Lógica de Negócio Isolada | A API é a única fonte de verdade: o cliente não decide FIFO, reinvestimento, suficiência de saldo ou validade de intervalo (envia e exibe a recusa). Derivações permitidas e **apenas** elas, todas em `domain/` puras: formatação, somas exatas, variação total (floor a −∞), estimativas rotuladas "não vinculantes" (compra truncada, venda para cima), ordenação, grade de slots, validação de formato (parser pt-BR, campos de cadastro, formato de data). Resultado exibido após operação = resposta da API (`setQueryData` com o `balance` devolvido; tela de resultado só com campos da resposta). | ✅ |
| III | Erro como Valor | Portas devolvem `Result<T, ApiError>`; `ApiError` é união discriminada de 16 kinds (todos os problem types da 001 + `RateLimited`, `NetworkError`, `Timeout`, `OutcomeUnknown`, `ContractViolation`). Exceções de `fetch`/Zod/`AbortSignal` são capturadas no cliente HTTP (fronteira de infraestrutura) e nunca saem dela. **Ponte Result ↔ Query (justificada)**: o `queryFn`/`mutationFn` em `interface/queries/result-bridge.ts` é o único ponto que converte `err` em rejeição — lança o **valor** `ApiError` (não uma `Error`), tipado globalmente (`Register.defaultError = ApiError`), porque o TanStack Query exige rejeição para gerir status, retry e "dado anterior + erro" (base do estado `stale`). Os hooks reexpõem um estado discriminado com `error: ApiError`; componentes não usam `try/catch` nem `unknown`. O `throw` e o `catch` **não cruzam camadas**: ambos acontecem na interface (lançado em `result-bridge.ts`, capturado pelo TanStack Query no mesmo módulo); `infrastructure/` devolve `Result`, `application/` define `Result`/`ApiError`, e nenhuma dessas camadas lança nem captura. A regra `@typescript-eslint/only-throw-error` fica ativa em todo o projeto e é desligada por override **somente** em `result-bridge.ts`. Isso mantém o erro como valor tipado em todas as camadas e confina o mecanismo do framework a um módulo auditável (Princípio V: não reimplementar a máquina de estados do Query). Toda tela mapeia cada `kind` para mensagem pt-BR (tabela em [api-client.md](./contracts/api-client.md)); teste de componente exige mensagem para todos os kinds (SC-005). | ✅ (ponte justificada) |
| IV | Desenvolvimento Guiado por Testes | Red → Green → Refactor; tarefas de teste obrigatórias em `tasks.md`. Unit: todo `domain/` + mapeador problem+json; Component (Browser Mode + MSW): cada tela/bloco com sucesso, vazio e cada erro, prévia → confirmação, duplo clique, expiração com prévia aberta; E2E: 9 user stories + axe + sessão + SC-008; Smoke: fluxo real no compose. **Cliente web**: handlers e fixtures do MSW derivados de `contracts/http-api.md` da 001 e validados — sucesso e `problem+json` — contra a **cópia do OpenAPI da 001** (`web/tests/contract/openapi-001.json`, gerada de `GET /docs/json` por `pnpm contract:sync`; o CI falha se a cópia divergir do backend), e **não** contra os schemas do cliente — a simulação não pode inventar comportamento; teste complementar garante que os schemas Zod do cliente aceitam toda fixture válida pelo OpenAPI; derivações têm testes unitários sem tela e sem rede; caminhos de erro de cada tela cobertos. | ✅ |
| V | Simplicidade | Um pacote, uma SPA, rotas em código (sem codegen), sem container de DI (funções em `main/`), sem i18n/datas/decimal, sem SSR/PWA, sem atualização otimista, caso de uso só onde há orquestração (`registerAndLogin`). Bibliotecas adicionais justificadas em Complexity Tracking. | ✅ (com justificativas) |
| VI | Agnosticismo Tecnológico | Tecnologias decididas só aqui e em research.md. `domain/` e `application/` não importam React, TanStack, Zustand, Zod, RAC ou Recharts (lint `no-restricted-imports`); o acesso a transporte, armazenamento e canal entre abas passa por portas. Trocar Recharts, o roteador ou o cache não toca domínio/aplicação. | ✅ |

**Engineering Standards do cliente web**:

| Padrão | Como o plano atende | Status |
|--------|---------------------|--------|
| Acessibilidade | React Aria Components em todo controle; tokens com contraste AA; estados por texto + cor (alta/queda/estável; atual/desatualizada); tabela completa como alternativa ao gráfico com lacunas sinalizadas; `accessibilityLayer` do Recharts; axe em 9 telas × 2 larguras no E2E; checklist manual NVDA/VoiceOver no quickstart. | ✅ |
| Segurança no Cliente | Token só em memória + `sessionStorage` e no header; nunca em URL (`redirect` é enum de pathnames), log ou `ApiError`; senha só no estado do formulário; expiração checada por timer, `visibilitychange`/foco, `pageshow` e antes de cada requisição; "Sair"/expiração → `sessionStorage.clear` + `queryClient.clear` + BroadcastChannel + `replace`; CSP restritiva, `nosniff`, `Referrer-Policy`, `frame-ancestors 'none'` no nginx; E2E e smoke rodam atrás do nginx real e **falham em qualquer violação de CSP**. | ✅ |
| Integridade Financeira na Interface | `Money`/`BitcoinAmount` em `bigint`; respostas decodificadas por schema e exibidas por formatação exata; parser pt-BR sem float e sem arredondar (recusa 3+ casas); estimativas: compra truncada, venda ceil, variação floor a −∞ (`divideFloor` corrige a truncagem do bigint); `Number()` só para posicionar pontos no gráfico; `NumberField` proibido. | ✅ |
| Localização | Textos pt-BR centralizados; `Intl.NumberFormat`/`Intl.DateTimeFormat` `pt-BR` com `timeZone: America/Sao_Paulo`; `I18nProvider locale="pt-BR"` no RAC (DateField dd/mm/aaaa); formatos `R$ 1.234,56`, `0,00028572 BTC`, `+1,23%`, `30/10/2026 13:10`. | ✅ |
| Responsividade | Layout mobile-first com Tailwind; cabeçalho fixo com saldo e "Sair" fora do menu compacto em < 768 px; Posição e Extrato como **cartões empilhados** abaixo de 768 px e tabela a partir de 768 px (sem rolagem horizontal; a tabela do gráfico tem 3 colunas curtas e cabe em 360 px); E2E em 360 px e 1280 px sem `scrollWidth > clientWidth`; zoom 200 % no checklist manual. | ✅ |
| Padronização e Sintaxe | ESLint 9 flat em `web/` (ESLint 10 não é suportado por `eslint-plugin-jsx-a11y` 6.10; research.md §17) com typescript-eslint type-checked, react-hooks, jsx-a11y, check-file kebab-case, naming-convention PascalCase para componentes/tipos, `no-restricted-imports` por camada e `only-throw-error` com override só em `result-bridge.ts`; Prettier + plugin Tailwind; `typecheck`; scripts `lint`, `format:check`, `typecheck`, `contract:sync --check`, `test:*`, `build` — todos em CI. | ✅ |
| Segurança e Dados Sensíveis / Integridade de Valores (gerais) | Cobertos acima; nenhum segredo no código (`VITE_*` só para base URL opcional). | ✅ |

**Resultado do gate (pré-pesquisa)**: PASS. **Re-check pós-design (Phase 1, reexecutado
após as correções de 2026-10-30)**: PASS — o [data-model.md](./data-model.md) mantém todas as
derivações em `domain/` puras (inclusive a checagem de expiração e o tratamento de mutation
pendente como `OutcomeUnknown`); os contratos ([api-client.md](./contracts/api-client.md),
[routes.md](./contracts/routes.md)) não introduzem regra de negócio no cliente nem acoplam
telas ao transporte; a ponte Result ↔ Query continua confinada a um módulo, com `throw`/`catch`
sem cruzar camadas e exceção de lint restrita a esse arquivo (Princípio III); a fidelidade do
mock passa a ser verificada contra o OpenAPI da própria API, não contra o cliente (Princípio
IV); a dependência do `trustProxy` deixou de ser "em aberto" e virou pré-requisito explícito
do smoke e da entrega, sem código nesta feature (Princípio VI, Fora do escopo da spec).

## Project Structure

### Documentation (this feature)

```text
specs/002-frontend-web/
├── plan.md              # Este arquivo
├── research.md          # Phase 0: decisões, alternativas e risco do rate limit
├── data-model.md        # Phase 1: entidades de apresentação e derivações
├── quickstart.md        # Phase 1: dev, testes, compose, checklist manual de a11y
├── contracts/
│   ├── api-client.md    # Portas, endpoints da 001, problem type → ApiError → mensagem
│   └── routes.md        # Rotas, search params, proteção, redirecionamentos
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
web/                                   # projeto independente (pnpm, Node 24)
├── package.json  pnpm-lock.yaml  index.html
├── vite.config.ts                     # plugin-react, @tailwindcss/vite, proxy /v1 → :3000
├── vitest.config.ts                   # projects: unit (node), component (browser, publicDir tests/public), build (orçamento)
├── playwright.config.ts               # projects: e2e (nginx via docker-compose.e2e.yml + @msw/playwright 0.7.0), smoke (compose completo)
├── scripts/sync-openapi.ts            # pnpm contract:sync [--check]: GET /docs/json da 001 → tests/contract/openapi-001.json
├── tsconfig.json  tsconfig.app.json  tsconfig.node.json
├── eslint.config.js  .prettierrc      # ESLint 9 flat; override only-throw-error só em result-bridge.ts
├── Dockerfile                         # build (node:24) → runtime (nginx-unprivileged)
├── nginx/default.conf                 # SPA fallback, cache, CSP/headers, proxy /v1 → api:3000 (upstream por variável + resolver)
├── public/                            # favicon (sem service worker)
├── src/
│   ├── domain/
│   │   ├── result.ts  money.ts  bitcoin-amount.ts  integer-math.ts
│   │   ├── amount-input.ts            # parseAmountPtBr / formatAmountInput
│   │   ├── format.ts                  # formatMoney, formatBtc, formatBasisPoints, formatDate(Time)
│   │   ├── preview.ts                 # estimateBuy (trunc), estimateSell (ceil)
│   │   ├── wallet-summary.ts          # somas exatas, variação floor −∞, direção
│   │   ├── statement-order.ts         # newest first, últimas N
│   │   ├── quote-history-grid.ts      # slots de 10 min, lacunas null, linhas de tabela
│   │   ├── session-expiry.ts          # computeExpiresAt, remainingMs, isExpired
│   │   └── models/                    # Quote, HistoryPoint, Investment, Position, StatementEntry, DailyVolume, resultados
│   ├── application/
│   │   ├── api-error.ts               # união discriminada (16 kinds)
│   │   ├── ports/                     # auth-gateway.ts wallet-gateway.ts quote-gateway.ts investment-gateway.ts statement-gateway.ts session-storage.ts session-broadcast.ts
│   │   └── use-cases/register-and-login.ts
│   ├── infrastructure/
│   │   ├── http/                      # http-client.ts problem-details.ts api-error-mapper.ts
│   │   ├── schemas/                   # primitives.ts problem.ts accounts.ts wallet.ts quotes.ts investments.ts statement.ts
│   │   ├── gateways/                  # http-auth-gateway.ts ... http-statement-gateway.ts
│   │   └── session/                   # browser-session-storage.ts broadcast-channel-session-broadcast.ts
│   ├── interface/
│   │   ├── app-context.ts             # useAppPorts()/useSessionController() via contexto da rota raiz (interface nunca importa infrastructure)
│   │   ├── router/                    # router.ts routes/{root,authenticated-layout}.tsx routes/*.ts guards.ts search-schemas.ts protected-paths.ts
│   │   ├── screens/                   # login/ register/ dashboard/ deposit/ buy/ sell/ positions/ statement/ market/ not-found/ route-error/ (route-error-screen, root-error-screen)
│   │   ├── components/
│   │   │   ├── ui/                    # button, text-field, amount-field, date-field, dialog, alert, badge, skeleton, table, menu (RAC + Tailwind)
│   │   │   ├── layout/                # app-shell, header (saldo + sair), balance-indicator, main-nav, use-page-title
│   │   │   ├── blocks/                # quote-panel, wallet-summary, quote-chart (lazy Recharts), quote-table, chart-or-table, daily-volume, recent-entries, operation-result, preview-dialog, position-list (tabela ≥ 768 px / cartões < 768 px), statement-list (idem), statement-filter
│   │   │   └── feedback/              # block-error (tentar de novo), empty-state, loading-state, verify-operation-notice
│   │   ├── queries/                   # query-client.ts query-keys.ts result-bridge.ts use-financial-mutation.ts use-balance.ts use-current-quote.ts use-quote-history.ts use-positions.ts use-daily-volume.ts use-statement.ts use-deposit.ts use-purchase.ts use-redemption.ts
│   │   ├── session/                   # session-store.ts (zustand) session-controller.ts use-session-expiry.ts
│   │   ├── forms/                     # register-schema.ts login-schema.ts amount-schema.ts statement-filter-schema.ts
│   │   ├── errors/api-error-messages.ts
│   │   ├── i18n/messages.ts           # textos pt-BR
│   │   └── theme/tokens.css           # @theme (Tailwind 4)
│   └── main/
│       ├── main.tsx                   # composition root: gateways, QueryClient, router, providers
│       └── container.ts
└── tests/
    ├── unit/                          # espelha src/domain e src/infrastructure/http|schemas
    ├── component/                     # por tela e bloco (Browser Mode + MSW); setup.ts support/render.tsx
    ├── e2e/                           # stories/*.spec.ts a11y.spec.ts session.spec.ts perf.spec.ts security-headers.spec.ts support/{csp-fixture,msw,session,a11y,viewport}.ts
    ├── smoke/                         # real-flow.spec.ts (compose + Mailpit)
    ├── msw/                           # handlers/ fixtures/ scenarios.ts
    ├── contract/                      # openapi-001.json (cópia sincronizada) fixtures.contract.test.ts client-schemas.contract.test.ts
    ├── build/bundle-budget.test.ts    # ≤ 220 kB gzip no chunk inicial; recharts só em chunk lazy
    └── public/mockServiceWorker.js    # servido só pelo projeto component

docker-compose.yml                     # (raiz) + serviço `web` (build ./web, 8080:8080, depends_on api healthy); `api` deixa de publicar 3000
docker-compose.dev.yml                 # (raiz) + `api` publica 127.0.0.1:3000 para o proxy do Vite
docker-compose.e2e.yml                 # (raiz, novo) só `web`, depends_on !reset, monta web/dist (E2E atrás do nginx real)
```

Imports permitidos: `interface → application → domain`; `infrastructure → application/domain`;
`main → todos`; ninguém importa `main`. Verificado por `no-restricted-imports`
(tabela em research.md §17).

**Structure Decision**: pacote único `web/` separado do backend da raiz, organizado por
camada (não por módulo de negócio, pois o cliente não tem regras de negócio próprias e as
telas cruzam módulos), com testes em `web/tests/` por tipo. O compose da raiz ganha o serviço
`web`; o backend não é movido nem alterado.

## Dependencies (registradas, sem código nesta feature)

| Dependência | Situação verificada | Comportamento adotado |
|-------------|--------------------|-----------------------|
| **`trustProxy` na API (rate limit por IP atrás do nginx) — PRÉ-REQUISITO** | `src/main/build-app.ts` cria `fastify()` sem `trustProxy` e registra `@fastify/rate-limit` com a chave padrão `request.ip` → atrás do `web`, todos os usuários compartilham 120/min e 10/min (research.md §15). | Pré-requisito do `test:smoke` e da entrega no compose, corrigido **antes** pelo fluxo de bugfix da 001: `TRUST_PROXY` como número de hops (`1`) ou IPs/CIDRs do nginx (nunca `true`), `fastify({ trustProxy })` e teste de integração com `X-Forwarded-For`. Esta feature faz a sua parte: o nginx envia `X-Forwarded-For`/`X-Real-IP` e o compose deixa de publicar a porta da API, de modo que só o proxy a alcança. O quickstart lista a verificação como passo obrigatório antes do smoke. |
| Logout no servidor | inexistente (Assumptions da 001) | encerramento só no dispositivo (FR-007) |
| Reenvio idempotente de operação | inexistente | nunca reenvia; `OutcomeUnknown` orienta a conferir saldo/extrato |
| Erro distinto "< 1 satoshi" | mesmo `invalid-amount` | Compra valida formato antes; `InvalidAmount` da API vira "pequeno demais" |
| Erro distinto "sem investimentos" na venda | `redemption-exceeds-available` | posição vazia desabilita o formulário |
| "Últimas N movimentações" | inexistente | derivada do extrato padrão de 90 dias |

## Complexity Tracking

| Componente | Requisitos atendidos | Alternativa mais simples rejeitada porque |
|------------|---------------------|-------------------------------------------|
| **TanStack Router** | FR-001, FR-009, FR-011 (proteção e destino pós-login validado), FR-041 (filtro do extrato na URL), FR-060 (`replace` ao sair), SC-008 (lazy por rota) | Roteador manual/`useState` perde URL navegável, "voltar", deep link e validação de search params; React Router não valida search params nem tem `beforeLoad` tipado. |
| **React Aria Components** | FR-062, SC-007 (WCAG 2.2 AA em 9 telas), FR-047 (toggle e tabela acessíveis), diálogo de prévia com foco gerenciado, `DateField` pt-BR (FR-041) | Componentes próprios exigiriam reimplementar foco, ARIA, teclado e toque para botão, campo, diálogo, menu, toggle, tabela e data — alto risco de violações; Radix/shadcn não tem `DateField`. |
| **React Hook Form (+ resolvers)** | FR-002 (erro por campo antes do envio e erros da API junto ao campo), FR-020/24/35 (campo de valor), FR-041 (filtro) | `useState` por campo em 5 formulários duplica gestão de foco, touched e erros; RHF integra o schema Zod já exigido para validação de formato. |
| **MSW** | Princípio IV (API simulada fiel aos contratos da 001), testes de componente e E2E sem rede, cenários de erro por `kind` | `vi.fn()` nos gateways testaria telas sem o cliente HTTP real nem o mapeamento problem+json; fixtures soltas não seriam validadas pelos schemas. MSW permite um único conjunto de handlers para component e E2E. |
| **Playwright (+ axe, @msw/playwright 0.7.0)** | SC-006/SC-007 (axe em 360/1280), SC-008 (perfil 150 ms / 1,6 Mbps contra o nginx), SC-009 (segunda aba, "voltar", sessionStorage), CSP sem violações, smoke real | Vitest Browser Mode não cobre múltiplas abas, bfcache, throttling de rede nem cabeçalhos do servidor; já é o provedor do Browser Mode (sem segundo runner). O binding oficial evita worker script; alternativa `page.route` própria registrada em research.md §16. |
| **Container nginx (serviço `web`) + `docker-compose.e2e.yml`** | FR-061/Segurança no Cliente (CSP, headers), SC-008 (cache de assets e medição no servidor real), mesma origem para `/v1` (sem CORS e sem token cross-origin), paridade com o compose da 001; E2E atrás do nginx real detecta violação de CSP | Servir pelo Fastify (`@fastify/static`) altera o backend; `vite preview` não é servidor de produção nem envia CSP, logo não serve para validar CSP nem SC-008. |
| **Ponte Result ↔ TanStack Query** | Princípio III com TanStack Query (status, retry, `stale` = dado anterior + erro, invalidação, `setQueryData` para FR-013/FR-033/FR-048/FR-049) | Reimplementar cache/refetch/retry sobre `Result` duplica uma máquina de estados madura; usar `Result` como `data` perderia `isError`, retry seletivo e "dado anterior em erro". A conversão fica em um módulo, lança o valor tipado e os componentes nunca veem exceções. |
