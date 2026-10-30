# Research: Frontend Web do Cliente (feature 002)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Constitution**: 1.1.0

Cada seção registra **Decisão**, **Justificativa** e **Alternativas consideradas**. Versões citadas
foram verificadas como estáveis em 2026-10-30. O contrato consumido é o da feature 001
([contracts/http-api.md](../001-bitcoin-investment-api/contracts/http-api.md)); nenhuma decisão
abaixo altera o backend.

---

## 1. Estrutura do repositório e toolchain

**Decisão**: projeto independente em `web/` com `package.json` próprio, pnpm 10 e Node.js 24 LTS.
O backend permanece na raiz, intocado. Código, identificadores e nomes de arquivo em inglês;
textos da interface em pt-BR. Arquivos e pastas em kebab-case (verificado por
`eslint-plugin-check-file`, como no backend); componentes React exportados em PascalCase
(verificado por `@typescript-eslint/naming-convention`).

**Justificativa**: o cliente web tem ciclo de build, dependências e testes distintos da API;
um pacote separado evita contaminar o `node_modules`, o lint e o `tsconfig` da 001. Reusar a
convenção kebab-case mantém um único padrão no repositório (Engineering Standards ›
Padronização).

**Alternativas**: (a) monorepo com workspaces pnpm — descartado porque exigiria mover o
backend para `apps/api`, o que a feature proíbe; (b) `frontend/` dentro de `src/` — mistura
duas aplicações no mesmo `tsconfig` e lint.

## 2. Linguagem e compilador

**Decisão**: TypeScript 6.0, `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`,
`verbatimModuleSyntax`, `moduleResolution: bundler`, `target: ES2024` (bigint nativo). **Não**
usar TypeScript 7: o typescript-eslint estável só suporta `< 6.1`.

**Justificativa**: mesmas flags do backend; `exactOptionalPropertyTypes` evita `undefined`
implícito em props e em search params opcionais. ES2024 garante `bigint` e `Intl` modernos
sem polyfills.

**Alternativas**: TS 7 (Go) — lint ainda não suporta; TS 5.9 — sem motivo para ficar atrás.

## 3. Framework de interface e build

**Decisão**: React 19.3 + react-dom 19.3 como SPA (sem SSR); Vite 8 com `@vitejs/plugin-react` 6.
Carregamento lazy por rota (`React.lazy` + rotas lazy do TanStack Router) e do Recharts.

**Justificativa**: a aplicação é integralmente autenticada; não há conteúdo público a indexar,
logo SSR não traz valor (Princípio V). Vite oferece proxy de dev para `/v1`, build com hash e
code-splitting necessários a SC-008.

**Alternativas**: Next.js / React Router framework mode (SSR) — infraestrutura extra sem
requisito; Preact — incompatibilidades com React Aria Components e Recharts.

## 4. Estilo e design system

**Decisão**: Tailwind CSS 4.3 via `@tailwindcss/vite`, configuração CSS-first em
`src/interface/theme/tokens.css` com `@theme` (cores, tipografia, espaçamento, raio, anel de
foco). Paleta validada para contraste WCAG 2.2 AA (texto normal ≥ 4.5:1; texto grande e
componentes de interface ≥ 3:1). Estados semânticos (alta/queda/estável; atual/desatualizada)
sempre acompanhados de texto ou ícone com rótulo, nunca só cor.

**Justificativa**: tokens em CSS mantêm o design system verificável e sem runtime JS; o plugin
Vite dispensa PostCSS. `prettier-plugin-tailwindcss` ordena classes de forma determinística.

**Alternativas**: CSS Modules puro — mais verboso para estados de foco/responsividade;
styled-components — runtime extra e CSS-in-JS incompatível com CSP sem `'unsafe-inline'` em
`style-src`.

## 5. Componentes acessíveis

**Decisão**: React Aria Components (RAC) 1.x como base de todos os elementos interativos:
`Button`, `TextField`, `Form`, `Dialog`/`Modal` (prévia de compra e venda), `Menu` (navegação
compacta em 360 px), `ToggleButtonGroup` (gráfico ↔ tabela), `DateField` (filtro do extrato)
dentro de `I18nProvider locale="pt-BR"`, `Table` (tabela do gráfico e, a partir de 768 px,
Posição e Extrato). Abaixo de 768 px, Posição e Extrato são renderizados como **cartões
empilhados** (`<ul>`/`<li>` com rótulo visível por campo, um cartão por investimento ou
movimentação), nunca como tabela com rolagem horizontal (SC-006, FR-063); a troca é feita
por CSS (`md:` do Tailwind) com os dois marcados por `hidden`/`md:block` e `aria-hidden`
coerente, de modo que leitores de tela recebam uma única representação. Estilo via Tailwind
com render props (`data-focus-visible`, `data-invalid`, `data-disabled`).

**Justificativa**: RAC entrega semântica ARIA, foco gerenciado, suporte a teclado, toque e
leitores de tela já testados, reduzindo o custo de SC-007 (0 violações WCAG). O `DateField`
pt-BR resolve a entrada dd/mm/aaaa com segmentos acessíveis sem biblioteca de datas.

**Alternativas**: Radix/shadcn — sem `DateField` nem `NumberField`, e o Dialog exige
composição manual de foco; headless UI — cobertura menor; componentes próprios — custo de
acessibilidade alto e risco para SC-007.

## 6. Roteamento

**Decisão**: TanStack Router 1.x com rotas definidas em código (`createRoute`), sem geração de
árvore (9 telas), search params validados por Zod (`validateSearch`), proteção em
`beforeLoad` (redireciona para `/login` com `redirect` = pathname) e `lazyRouteComponent` por
rota. `errorComponent` na rota raiz **e** em cada rota (mensagem genérica + "tentar de novo"
que refaz a rota; o da raiz é a última barreira para falhas de carregamento de chunk), de modo
que nenhuma tela fique em branco (FR-058). Detalhes em [contracts/routes.md](./contracts/routes.md).

**Justificativa**: search params tipados e validados cobrem o filtro do Extrato (FR-041) e o
destino pós-login (FR-009, FR-011) sem parsing manual; `beforeLoad` centraliza a proteção
(FR-001) e permite `replace` no logout (FR-060).

**Alternativas**: React Router 7 — search params não tipados, proteção por componente
wrapper; sem roteador (estado próprio) — perde URL navegável, "voltar" e deep link.

## 7. Estado de servidor e estado de cliente

**Decisão**: TanStack Query 5 para **todo** dado vindo da API; Zustand 5 **apenas** para
sessão (`token`, `expiresAt`) e preferências efêmeras de UI (ex.: gráfico ou tabela). Nenhum
dado da API é copiado para o Zustand. Regra verificada por lint: `src/interface/session/` não
importa dos hooks de query, e os hooks não importam o store.

**Ponte Result ↔ Query**: as portas devolvem `Result<T, ApiError>`. O `queryFn`/`mutationFn`
(em `src/interface/queries/result-bridge.ts`) é o **único** ponto que converte `err` em
rejeição: lança o próprio valor `ApiError` (não um `Error`), tipado globalmente via
`declare module '@tanstack/react-query' { interface Register { defaultError: ApiError } }`.
Os hooks expõem aos componentes um estado discriminado (`loading | success | error`, com
`error: ApiError`); componentes nunca usam `try/catch` nem leem `unknown`. O `throw` e o
`catch` **não cruzam camadas**: o lançamento ocorre dentro de `result-bridge.ts` e a captura é
feita pelo próprio TanStack Query, no mesmo módulo da interface; `infrastructure/` só devolve
`Result`, `application/` só define `Result`/`ApiError`. A regra
`@typescript-eslint/only-throw-error` permanece ativa em todo o projeto e é desligada por um
override de arquivo **exclusivamente** em `src/interface/queries/result-bridge.ts`.

**Justificativa**: o Query precisa de rejeição para gerir `status`, `retry`, `isError` com
dado anterior (que define "cotação desatualizada", FR-049) e `invalidateQueries`. Reimplementar
isso sobre `Result` duplicaria uma máquina de estados madura (Princípio V). A conversão é
confinada a um módulo, auditável, e a tipagem global impede que `unknown` vaze para telas.
Justificado no Constitution Check (Princípio III).

**Alternativas**: Redux Toolkit Query — exige copiar modelos para o store e não suporta
rejeição tipada por valor; SWR — sem mutations com estado nem `setQueryData` tipado;
`useEffect` manual — reimplementa cache, foco, intervalo e retry.

## 8. Formulários e entrada de valores

**Decisão**: React Hook Form 7 + Zod 4 + `@hookform/resolvers` para Cadastro, Login, Depósito,
Compra, Venda e filtro do Extrato. Campo de valor em reais é um `TextField` (`inputMode="decimal"`)
com parser pt-BR para `bigint` em `src/domain/amount-input.ts`: aceita `1.234,56`, `1234,5`,
`1234`, `0,50`; rejeita vazio, zero, negativo, 3+ casas (`10,005`, sem arredondar) e ponto
decimal ambíguo (`1234.56`: ponto é separador de milhar e só é aceito seguido de exatamente 3
dígitos). Máximo de 15 dígitos inteiros (regex de entrada da API). Ao perder o foco com valor
válido, o campo é reformatado para `1.234,56`; a prévia e o botão exibem `R$ 1.234,56`, e o
valor enviado é `toDecimalString()` dos centavos (`"1234.56"`), satisfazendo FR-056.

**NÃO** usar `NumberField` do RAC: converte para `number` (float), perde precisão em valores
grandes e arredonda silenciosamente, o que viola FR-055/FR-056.

**Justificativa**: RHF mantém o foco e erros por campo (FR-002), e o resolver Zod permite que a
mesma validação de formato seja testada sem React. O parser em `domain/` é puro e testável.

**Alternativas**: Formik — mais re-renderizações e API datada; máscara monetária (react-number-
format / imask) — usa float internamente ou exige configuração para string, e adiciona
dependência que o parser próprio dispensa.

## 9. Gráfico de cotação

**Decisão**: Recharts 3 (`LineChart` com duas `Line`, `connectNulls={false}`,
`accessibilityLayer`), carregado sob demanda (`React.lazy`) tanto na tela Mercado quanto no
bloco do Dashboard. O eixo Y recebe `Number(cents) / 100` **apenas** para posicionar os pontos;
tooltip e a tabela "ver como tabela" exibem a formatação exata dos valores da API (centavos
`bigint` → `R$ x.xxx,xx`). Lacunas entram como `null` na grade de slots de 10 min (sem
interpolação). A alternativa acessível (FR-047) é um `Table` do RAC com os mesmos pontos e
linhas "sem registro entre HH:mm e HH:mm" entre vizinhos não adjacentes.

**Justificativa**: Recharts tem `accessibilityLayer` (navegação por teclado entre pontos) e
suporte nativo a `null` como lacuna; a perda de precisão do `Number` é irrelevante para
posicionar pixels e não aparece em nenhum valor exibido.

**Alternativas**: visx/d3 — mais controle, muito mais código; Chart.js — canvas sem
acessibilidade nativa por ponto; tabela apenas — não atende FR-045/FR-046.

## 10. Formatação e localização

**Decisão**: `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })` alimentado
por `Number` apenas para **partes** (inteira e fracionária formatadas separadamente a partir
do `bigint`), ou formatação manual de milhar — o domínio implementa `formatMoney(Money)` sem
converter o valor inteiro para float. BTC: `formatBtc(BitcoinAmount)` com 8 casas e sufixo
` BTC`. Percentual: `formatBasisPoints(bp)` com sinal explícito (`+10,00%`, `−1,00%`,
`0,00%`). Datas: `Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ... })` para
`dd/mm/aaaa` e `dd/mm/aaaa HH:mm`. Sem biblioteca de datas nem de i18n; os textos pt-BR vivem em
`src/interface/i18n/messages.ts` como constantes tipadas.

**Justificativa**: `Intl` cobre separadores e fuso sem dependências; formatar a partir de
`bigint` elimina qualquer perda (FR-054, FR-055). Um único idioma não justifica i18n.

**Alternativas**: date-fns/Luxon — só para converter fuso, que `Intl` já faz; decimal.js —
`bigint` em centavos/satoshis basta (mesma decisão da 001).

## 11. Regras de sincronização de dados

| Dado | Decisão | Requisito |
|------|---------|-----------|
| Cotação atual | `refetchInterval: 60_000`, `refetchIntervalInBackground: false`, `refetchOnWindowFocus: true`, botão "atualizar agora" → `refetch()`. Estado derivado: `data && !isError` = **current**; `data && isError` = **stale**; `!data && isError` = **unavailable**; `!data && isPending` = loading. | FR-048 a FR-050, SC-010 |
| Posição após cotação | assinatura do `QueryCache` (criada no `createQueryClient`): sucesso da query de cotação → `invalidateQueries(['positions'])`. Prévias, valor disponível e resumo recalculam por derivação (`useMemo`) da cotação/posição atuais. | FR-033, FR-048 |
| Saldo | `staleTime: 0`; o layout autenticado assina `router.subscribe('onResolved')` e invalida `['balance']` a cada navegação. Após depósito/compra/venda: `setQueryData(['balance'], response.balance)` no `onSuccess` do hook, sem nova consulta. Erro com dado anterior = "desatualizado" + tentar de novo. | FR-013, FR-014 |
| Histórico e volume | `staleTime: 0`, `refetchOnMount: 'always'`, `refetchOnWindowFocus: false`, sem `refetchInterval`; reconsultam a cada abertura da tela (mesmo com dado em cache de outra tela) e no botão "atualizar"; o dado anterior permanece visível durante a reconsulta (`placeholderData: keepPreviousData`). | Assumptions da spec |
| Extrato / últimas 5 | mesma query `['statement', { from?, to? }]`; o Dashboard usa a chave sem filtro e deriva as 5 mais recentes. | FR-019, FR-040 |
| Mutations financeiras | `retry: 0`, sem `useOptimistic` nem `onMutate` otimista; botão `isDisabled` enquanto `isPending`; trava adicional: o handler ignora o evento se já há mutação pendente (`mutation.isPending`), cobrindo o duplo clique antes do re-render. `Timeout`/`NetworkError` após o envio viram `OutcomeUnknown` no gateway (ver §13); mutation financeira ainda pendente no instante da expiração da sessão também é tratada como `OutcomeUnknown` (ver §12). | FR-026, FR-051, FR-052 |
| Retry de queries | `retry: (n, e) => n < 1 && isRetryable(e)`; não retentável: todos os 4xx (`ValidationFailed`, `InvalidAmount`, `InvalidDateRange`, `InvalidCredentials`, `Unauthenticated`, `NotFound`, `EmailAlreadyRegistered`, `InsufficientBalance`, `RedemptionExceedsAvailable`, `RateLimited`). "Tentar de novo" de um bloco chama o `refetch` daquela query apenas. | FR-015, FR-018 |

## 12. Sessão e segurança no cliente

**Decisões**:

- **Armazenamento**: store Zustand `session` com `{ token, expiresAt }` persistido em
  `sessionStorage` (porta `SessionStorage`); `expiresAt = loginAt + expiresIn × 1000 − 5000`
  (margem de 5 s). Sobrevive ao F5, some ao fechar a aba; aba nova exige login (aceito).
- **Checagem de expiração** (`isExpired(expiresAt, now)`, pura) em quatro pontos:
  (1) `setTimeout(expiresAt − now)` recriado a cada login/F5 (instante exato, FR-008);
  (2) `visibilitychange` → visível e `focus` da janela (timers são estrangulados em abas em
  segundo plano); (3) `pageshow` com `persisted === true` (bfcache); (4) **antes de cada
  requisição**: `result-bridge.ts` chama `sessionController.ensureActive()` antes de invocar
  a porta — se expirada, dispara o fluxo abaixo e devolve `Unauthenticated` sem tocar a rede.
  Ao expirar: fecha diálogos de prévia (estado de UI é resetado ao desmontar o layout
  autenticado), `session.clear()`, `queryClient.clear()`, `navigate({ to: '/login', search:
  { reason, redirect }, replace: true })`. `reason` = `expired`, ou `expired-during-operation`
  se o `mutationCache` tinha mutação financeira pendente (US1 cenário 11): essa mutação é
  marcada como `OutcomeUnknown` (o cliente não pode saber se a API a processou), nunca é
  reenviada e, após o novo login, a tela de origem abre com `notice=verify-operation`
  ("confira saldo e extrato antes de tentar de novo").
- **401 da API**: `QueryCache.onError`/`MutationCache.onError` com `error.kind ===
  'Unauthenticated'` dispara o mesmo fluxo. `InvalidCredentials` (login) é outro `kind` e não
  dispara.
- **Destino pós-login**: só `pathname`, validado por Zod contra a lista de rotas protegidas;
  qualquer outro valor cai em `/` (previne open redirect). Nada digitado é preservado (FR-011).
- **Sair**: `session.clear()` → `sessionStorage.removeItem`, `queryClient.clear()`,
  `SessionBroadcast.publish({ type: 'logout' })`, `navigate({ to: '/login', replace: true })`.
  Outras abas, ao receber a mensagem, executam o mesmo `clear` + navegação; `beforeLoad`
  bloqueia "voltar".
- **Credenciais**: token só em memória/`sessionStorage` e no header `Authorization`; nunca em
  URL, `console`, mensagens ou `ApiError`. Senha vive apenas no estado do formulário até o
  envio (`autoComplete="current-password"` / `"new-password"`).
- **Cabeçalhos do nginx**: `Content-Security-Policy: default-src 'self'; script-src 'self';
  style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors
  'none'; base-uri 'self'; form-action 'self'`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`. Sem scripts nem estilos inline (Vite gera módulos externos;
  Tailwind compila para arquivo CSS; Recharts não injeta `<style>`). Como o token é acessível a
  JS (sessionStorage), a CSP é a principal mitigação de XSS.

**Justificativa**: a API não tem logout nem refresh (Dependencies da spec); o cliente precisa
encerrar localmente de forma completa (FR-007, FR-060) e detectar a expiração no instante
exato (FR-008). `sessionStorage` é isolado por aba e não sobrevive ao fechamento, o menor
escopo que ainda atende ao F5.

**Alternativas**: cookie `HttpOnly` — exigiria mudança na API (fora de escopo); `localStorage`
— compartilha entre abas e persiste após fechar, aumentando a exposição; só memória — perde a
sessão no F5, que a spec não exige mas penaliza a experiência.

## 13. Cliente HTTP e erros como valor

**Decisão**: `src/infrastructure/http/http-client.ts` sobre `fetch`, base URL relativa `/v1`,
header `Authorization: Bearer` obtido por `getToken()` (injetado pelo composition root),
`AbortSignal.timeout(15_000)`, `Accept: application/json, application/problem+json`. Toda
resposta é validada por schema Zod (`src/infrastructure/schemas/`); respostas fora do contrato
(status inesperado, JSON inválido, schema não casado, problem type desconhecido) viram
`ContractViolation`. Problem Details (RFC 9457) são mapeados por **sufixo do `type`** (não
pelo status) em `api-error-mapper.ts`, com `Retry-After` lido para `RateLimited` e
`QuoteUnavailable`. Exceções de `fetch`/`AbortError`/Zod são capturadas aqui e viram
`NetworkError`/`Timeout`/`ContractViolation`. Nos gateways de operação financeira
(`deposit`, `purchase`, `redeem`), `NetworkError` e `Timeout` são convertidos em
`OutcomeUnknown` porque a requisição pode ter sido processada.

**Justificativa**: o status 401 é compartilhado por `invalid-credentials` e `unauthenticated`
com semânticas distintas; só o `type` desambigua. A validação Zod das respostas é o que
garante que telas nunca recebam dados fora do contrato (Princípio III) e é reusada pelo teste
que valida as fixtures do MSW (Princípio IV).

**Alternativas**: axios/ky — abstrações sobre `fetch` sem ganho real; interceptors
globais — espalham tratamento de erro; `openapi-fetch` com tipos gerados de `/docs/json` —
acopla o build do cliente ao backend em execução; os schemas manuais são pequenos (10 rotas) e
derivados do contrato de design.

## 14. Entrega e ambientes

**Decisão**:

- **Dev**: `vite.config.ts` com `server.proxy['/v1'] = { target: 'http://localhost:3000' }`;
  a API roda via `pnpm dev:api` na raiz (ou `docker compose up api`). Mesma origem, sem CORS
  (`CORS_ORIGINS` pode ficar vazio).
- **Produção/compose**: `web/Dockerfile` multi-stage — estágio `build` (`node:24-bookworm-slim`,
  `pnpm install --frozen-lockfile`, `pnpm build`) e estágio `runtime`
  (`nginxinc/nginx-unprivileged:stable-alpine`, usuário não-root, porta 8080). `web/nginx/default.conf`:
  `root /usr/share/nginx/html`; `location /v1/ { proxy_pass http://api:3000; proxy_set_header
  X-Forwarded-For $proxy_add_x_forwarded_for; proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-Proto $scheme; }`; `location /assets/ { expires 1y; add_header
  Cache-Control "public, immutable"; }`; `location / { try_files $uri /index.html; }` com
  `index.html` em `Cache-Control: no-store`; cabeçalhos de segurança da §12. Novo serviço
  `web` no `docker-compose.yml` da raiz: `build: ./web`, `ports: ['8080:8080']`,
  `depends_on: api (healthy)`, healthcheck `wget --spider http://127.0.0.1:8080/`.
- O serviço `api` do compose **deixa de publicar a porta 3000**: o único caminho até a API é
  o nginx, pré-condição para a correção do `trustProxy` confiar apenas no proxy (§15).
  `docker-compose.dev.yml` passa a publicar `127.0.0.1:3000:3000` para o proxy do Vite
  quando a API roda em container em desenvolvimento. `/docs` e `/health` ficam acessíveis
  só de dentro da rede do compose (ex.: `docker compose exec api wget -qO- localhost:3000/health`).
- `docker-compose.e2e.yml` (raiz): override que sobe **somente** `web` com `depends_on:
  !reset []`, monta `./web/dist` em `/usr/share/nginx/html:ro` (sem rebuild da imagem) e
  usa o mesmo `default.conf`. Para o nginx iniciar sem o serviço `api`, o `proxy_pass` usa
  variável com `resolver 127.0.0.11 valid=10s` (`set $api http://api:3000; proxy_pass $api;`),
  o que não muda o comportamento em produção. O E2E roda **atrás desse nginx** (§16): os
  cabeçalhos de CSP/segurança testados são os reais.

**Justificativa**: proxy reverso na mesma origem elimina CORS e mantém o token fora de
cross-origin; nginx serve estáticos com cache correto e fallback de SPA. Imagem não-root
segue o padrão do backend.

**Alternativas**: servir o build pelo próprio Fastify (`@fastify/static`) — altera o backend;
Caddy — equivalente, mas nginx já é o padrão do time para headers e cache.

## 15. RISCO INVESTIGADO: rate limit por IP atrás do proxy

**Investigação (código da 001, `src/main/build-app.ts`)**: `fastify({ loggerInstance, genReqId })`
é criado **sem** `trustProxy`. `@fastify/rate-limit` é registrado com `global: true`, `max`
= 120/min, `redis`, e **sem** `keyGenerator` — o padrão é `request.ip`. Sem `trustProxy`,
`request.ip` é o endereço do socket, ou seja, o IP do container `web` (nginx). As rotas
`POST /v1/accounts` e `POST /v1/auth/login` usam `config.rateLimit` com 10/min, mesma chave.
Não há `TRUST_PROXY` em `env.ts` nem menção em `.env.example`, `Dockerfile` ou compose.

**Conclusão**: atrás do nginx **todos os usuários compartilham** os limites de 120/min global e
10/min de login/cadastro. Com a cotação atualizando a cada 60 s por tela aberta mais saldo a
cada navegação, 2 a 3 usuários simultâneos já esgotam o limite global, e 10 logins/min
bloqueiam o cadastro de toda a base.

**Decisão**: a correção é **pré-requisito** do smoke test (`test:smoke`) e da entrega no
compose desta feature, e MUST ser feita **antes**, pelo fluxo de bugfix da feature 001 (teste
que reproduz o defeito + correção), sem código nesta feature. Requisitos da correção, para
que o smoke e o compose a considerem atendida:

1. `TRUST_PROXY` em `env.ts`, aceito como **número de hops** (`1`, um único nginx à frente) ou
   **lista de IPs/CIDRs do nginx** (rede do compose), passado a `fastify({ trustProxy })`.
   `true` (confiar em qualquer `X-Forwarded-For`) é **vedado**: permitiria forjar o IP.
2. O compose **não publica a porta da API** (esta feature remove `ports: 3000:3000` do
   serviço `api`; §14), de modo que só o nginx alcança a API e o header não pode ser forjado
   por um cliente direto.
3. Teste de integração na 001: requisição com `X-Forwarded-For: 203.0.113.7` vinda do proxy
   confiável gera a chave `rate-limit:203.0.113.7` no Redis; a mesma requisição de origem não
   confiável usa o IP do socket.

O nginx desta feature **já envia** `X-Forwarded-For` (`$proxy_add_x_forwarded_for`),
`X-Real-IP` e `X-Forwarded-Proto`. O `quickstart.md` lista a verificação (chaves por IP real
no Redis) como passo obrigatório antes do smoke. Nenhum contorno no cliente é possível nem
desejável (o limite é defesa da API).

**Alternativas rejeitadas**: desligar o rate limit no compose (`RATE_LIMIT_GLOBAL_PER_MINUTE`
alto) — mascara o problema e remove uma proteção; nginx fazendo rate limit por IP real
(`limit_req`) — duplica a política em outro lugar e não corrige a chave da API; manter a
dependência "em aberto" e entregar o compose mesmo assim — entregaria um ambiente em que o
segundo usuário derruba o primeiro.

## 16. Estratégia de testes

| Tipo | Ferramentas | Escopo | Decisões |
|------|-------------|--------|----------|
| Unit | Vitest 5, ambiente Node, projeto `unit` | todo `src/domain/` (parse pt-BR, formatação, estimativas, resumo com variação negativa, ordenação, grade de slots, expiração), `api-error-mapper`, schemas Zod | sem DOM; `fast-check` para propriedades do parser/formatador (round-trip `parse(format(x)) = x`) |
| Component | Vitest 5 Browser Mode com `@vitest/browser-playwright` (Chromium), `@testing-library/react` + `vitest-browser-react`, MSW 3 (`setupWorker`) | cada tela e bloco: sucesso, vazio, cada `ApiError`; prévia → confirmação; duplo clique; expiração com prévia aberta (timers falsos); 401 | o worker script fica em `tests/public/mockServiceWorker.js` e o projeto `component` usa `publicDir: 'tests/public'` — nada de service worker no build de produção; `QueryClient` novo por teste; `retry: false` nos testes de erro |
| Contrato das fixtures (fidelidade do mock) | Vitest `unit`; `@apidevtools/swagger-parser` (dereference) + `ajv` 8 (`Ajv2020`, OpenAPI 3.1 = JSON Schema 2020-12) + `ajv-formats` | `tests/contract/fixtures.contract.test.ts` valida **cada** fixture do MSW — respostas de sucesso e corpos `problem+json`, por `(método, rota, status, content-type)` — contra a **cópia do OpenAPI da 001** em `tests/contract/openapi-001.json`, e **não** contra os schemas Zod do cliente | a fonte de verdade é o backend, não o cliente. `scripts/sync-openapi.ts` (`pnpm contract:sync`) baixa `GET /docs/json` da API em execução, normaliza (chaves ordenadas, 2 espaços) e grava a cópia; `pnpm contract:sync --check` só compara e sai com código ≠ 0 se divergir — o CI sobe a API (`docker compose up -d --wait api`) e roda o `--check` antes dos testes, falhando se a cópia estiver desatualizada. Teste complementar `tests/contract/client-schemas.contract.test.ts`: toda fixture aprovada pelo OpenAPI MUST ser aceita pelos schemas Zod de `src/infrastructure/schemas/` (detecta cliente mais estrito que o contrato). |
| Orçamento do bundle | Vitest projeto `build` (`pnpm test:budget`, após `vite build`) | `tests/build/bundle-budget.test.ts` lê `dist/.vite/manifest.json`, soma o gzip do `index.html` + entry + imports estáticos e exige ≤ 220 kB; exige que `recharts` esteja só em chunks lazy | verificação automatizada do orçamento de SC-008, independente de rede |
| E2E | Playwright 1.64 + `@msw/playwright` **0.7.0** (versão exata; handlers reusados via `page.route`, sem worker) + `@axe-core/playwright`; `webServer` = `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up --wait web` servindo `web/dist` **atrás do nginx real** (§14) | cenários de aceitação das 9 user stories; axe nas 9 telas em 360 px e 1280 px (SC-006, SC-007; `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`); "voltar" e segunda aba após "Sair" + inspeção de `sessionStorage` (SC-009); SC-008 com CDP `Network.emulateNetworkConditions` no perfil **150 ms RTT / 1,6 Mbps ↓ / 750 kbps ↑** (Lighthouse mobile), medindo `cabeçalho com saldo + primeiro bloco visível` ≤ 2 s contra o nginx do compose | **qualquer violação de CSP falha o teste**: fixture global registra `page.on('console')` e `page.on('pageerror')` e falha em mensagens `Refused to …`/`Content Security Policy`, além de um `addInitScript` que escuta `securitypolicyviolation` e expõe a lista; um teste dedicado assere os cabeçalhos (`Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`) na resposta de `/` |
| Smoke real | Playwright (projeto `smoke`) contra `docker compose up` completo com backend real, acessado **só por `http://localhost:8080`** (porta da API não publicada) | cadastro → depósito → compra → posição → venda → extrato, lendo o Mailpit para confirmar e-mails; mesma fixture de CSP do E2E (violação falha) | **pré-requisito**: correção do `trustProxy` na 001 (§15) verificada no quickstart; único teste que toca a API real; usa e-mail único por execução; consome 2 das 10 req/min de auth |
| Manual | checklist no [quickstart.md](./quickstart.md) | NVDA (Windows/Chrome) e VoiceOver (macOS/Safari) nas 9 telas; teclado | complementa a auditoria automatizada (SC-007) |

**Alternativas**: jsdom para componentes — RAC e Recharts dependem de layout/`ResizeObserver`
e geram falsos positivos; Cypress — segundo runner sem ganho; validar fixtures com os schemas
Zod do cliente — testaria o mock contra o próprio consumidor, não contra o contrato
publicado pela API; `vite preview` para o E2E — não envia os cabeçalhos do nginx, logo não
detectaria violação de CSP; `playwright-msw` (comunitário) — substituível pelo binding
oficial. **Alternativa registrada para `@msw/playwright`**: se a versão 0.7.0 regredir ou o
pacote for descontinuado, a substituição é um adaptador próprio de ~40 linhas em
`tests/e2e/support/msw-route.ts` que registra `page.route('**/v1/**')` e despacha cada
requisição aos mesmos handlers do MSW via `handleRequest` de `msw` (ou, no mínimo, a um
`Map<'METHOD /path', (req) => Response>` derivado das fixtures), mantendo os handlers e as
fixtures únicos para component e E2E.

## 17. Qualidade e automação

**Decisão**: **ESLint 9** (flat config) em `web/` — não ESLint 10, porque
`eslint-plugin-jsx-a11y` 6.10 declara `peerDependencies.eslint` até `^9` e a regra de
acessibilidade é obrigatória (FR-062); o backend continua com ESLint 10, pois são pacotes
independentes. Plugins: `typescript-eslint` (type-checked), `eslint-plugin-react-hooks`,
`eslint-plugin-jsx-a11y` 6.10, `eslint-plugin-check-file`, `no-restricted-imports` por camada
(ver tabela), `eslint-config-prettier`. `@typescript-eslint/only-throw-error` ativa em todo o
projeto com override desligando-a **somente** em `src/interface/queries/result-bridge.ts`
(§7). Prettier 3 com `prettier-plugin-tailwindcss`. Scripts: `dev`, `build`, `preview`,
`lint`, `format`, `format:check`, `typecheck`, `contract:sync`, `test:unit`,
`test:component`, `test:budget`, `test:e2e`, `test:smoke`, `test`. Quando o jsx-a11y
declarar suporte ao ESLint 10, a atualização é uma tarefa isolada.

| Pasta | Proibido importar | Motivo |
|-------|-------------------|--------|
| `src/domain/**` | qualquer pacote npm; `application/`, `infrastructure/`, `interface/`, `main/` | Princípio I e VI |
| `src/application/**` | `react*`, `@tanstack/*`, `zustand`, `zod`, `react-aria-components`, `recharts`; `infrastructure/`, `interface/`, `main/` | Princípios I e VI |
| `src/infrastructure/**` | `react*`, `@tanstack/*`, `zustand`, `react-aria-components`, `recharts`; `interface/`, `main/` | Princípio I |
| `src/interface/**` | `infrastructure/`, `main/`; `fetch` direto (regra `no-restricted-globals`) | telas sem transporte |
| `src/interface/session/**` | `src/interface/queries/**` | Zustand sem dado de API |
| `src/**` exceto `main/` | `src/main/**` | composição só na borda |

**Justificativa**: espelha o lint do backend, tornando a arquitetura verificável em CI
(Engineering Standards › Padronização).

## 18. Fora do plano (confirmado)

SSR, PWA/service worker em produção, biblioteca de i18n, biblioteca de datas, biblioteca
decimal, React Compiler, atualização otimista (`useOptimistic`/`onMutate`), e qualquer
alteração no backend — inclusive a correção do `trustProxy` (§15), que é pré-requisito
entregue pelo fluxo de bugfix da 001, não por esta feature.
