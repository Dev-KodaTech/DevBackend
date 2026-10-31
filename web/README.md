# Cliente web — Plataforma de Investimento em Bitcoins

SPA em React 19 + TypeScript (Vite) para o cliente final da API da feature 001. Especificação,
decisões e guia de validação completo em [`specs/002-frontend-web/`](../specs/002-frontend-web/)
— em especial o [quickstart](../specs/002-frontend-web/quickstart.md).

## Pré-requisitos

- Node.js 24 LTS e pnpm 10 (`corepack enable`).
- Docker Engine 24+ com Compose v2 (API em dev, E2E atrás do nginx, compose completo e smoke).
- Chromium do Playwright: `pnpm exec playwright install chromium`.

## Desenvolvimento

```bash
# raiz do repositório: API da 001 em 127.0.0.1:3000 (ver README da raiz)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait api

cd web
pnpm install
pnpm dev            # http://localhost:5173 ; /v1 é proxy para http://localhost:3000
```

O cliente sempre chama a API na mesma origem (`/v1`): em dev pelo proxy do Vite, no compose
pelo nginx. Por isso `CORS_ORIGINS` da API pode ficar vazio.

### Variáveis de ambiente

Nenhuma é necessária. O único `VITE_*` admitido pelo plano é uma base URL opcional da API, que
hoje não é usada (o padrão `/v1` cobre dev e compose). Não coloque segredos em `VITE_*`: tudo
que começa com esse prefixo vai para o bundle público.

## Qualidade estática

```bash
pnpm typecheck      # tsc strict (noUncheckedIndexedAccess, exactOptionalPropertyTypes)
pnpm lint           # ESLint 9: typescript-eslint, react-hooks, jsx-a11y, kebab-case, camadas
pnpm format:check   # Prettier + prettier-plugin-tailwindcss
```

## Testes por nível

| Comando               | O que roda                                                                                                                | Requisitos                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| `pnpm test:unit`      | Vitest (Node): domínio, schemas, mapeamento de erros e fixtures do MSW validadas contra `tests/contract/openapi-001.json` | —                                                    |
| `pnpm test:component` | Vitest Browser Mode (Chromium) + MSW: telas e blocos                                                                      | Chromium                                             |
| `pnpm test:budget`    | `vite build` + orçamento do chunk inicial (≤ 220 kB gzip, Recharts fora)                                                  | —                                                    |
| `pnpm test:e2e`       | build + nginx real (`docker-compose.e2e.yml`, sem API) + Playwright + MSW + axe                                           | Docker, Chromium                                     |
| `pnpm test:smoke`     | Playwright contra o compose completo, backend real, via `http://localhost:8080`                                           | compose no ar e gate do `trustProxy` (quickstart §4) |
| `pnpm test`           | unit + component + budget                                                                                                 |                                                      |

Recortes úteis do E2E: `--grep @a11y` (axe e rolagem horizontal nas 9 telas, 360 e 1280 px),
`--grep @security` (cabeçalhos do nginx), `--grep @session`. Qualquer violação de CSP falha os
testes E2E e o smoke.

O SC-008 (≤ 2 s com 150 ms RTT / 1,6 Mbps) fica no projeto `perf`, que roda depois do `e2e` num
worker só para não disputar CPU. Para rodá-lo isolado (com o nginx do E2E já no ar):
`pnpm exec playwright test --project perf --no-deps`.

Fidelidade do mock: `pnpm contract:sync` copia o OpenAPI da API em execução para
`tests/contract/openapi-001.json`; `pnpm contract:sync --check` só compara (usado no CI).

Relatórios: `playwright-report/` (HTML) e `test-results/` (traces em falha).

## Build e compose

```bash
pnpm build                  # tsc -b && vite build → dist/
# raiz do repositório: stack completa, cliente em http://localhost:8080
docker compose up -d --build --wait
```

A imagem (`Dockerfile`) serve `dist/` com nginx não-root na porta 8080: fallback de SPA,
`index.html` com `no-store`, assets com hash `immutable`, CSP e demais cabeçalhos de
`nginx/security-headers.conf`, e proxy de `/v1` para o serviço `api` (que não publica porta).

## Camadas e regra de imports

```text
src/
├── domain/          regras puras: dinheiro em centavos, BTC em satoshis, prévias, formatação
├── application/     portas (interfaces) e casos de uso; sem React, TanStack, Zustand nem Zod
├── infrastructure/  HTTP (fetch), schemas Zod das respostas, gateways, sessão no sessionStorage
├── interface/       React: rotas, telas, blocos, queries (TanStack Query), formulários, i18n
└── main/            composição: monta o container e renderiza a aplicação
```

| Camada           | Pode importar                                                        |
| ---------------- | -------------------------------------------------------------------- |
| `domain`         | nada além de si mesma                                                |
| `application`    | `domain`                                                             |
| `infrastructure` | `application`, `domain`                                              |
| `interface`      | `application`, `domain` (nunca `infrastructure`; sem `fetch` direto) |
| `main`           | todas                                                                |

Ninguém importa `main`. As regras são verificadas por `pnpm lint` (`no-restricted-imports` e
`no-restricted-globals` em `eslint.config.js`; tabela completa em research.md §17).
