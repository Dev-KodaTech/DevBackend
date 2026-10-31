# Quickstart: Frontend Web do Cliente (feature 002)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Contratos**: [contracts/](./contracts/)

Guia de execução e validação. Não contém código de implementação; os detalhes estão em
[research.md](./research.md), [data-model.md](./data-model.md) e nos contratos.

## Pré-requisitos

- Node.js 24 LTS e pnpm 10 (`corepack enable`).
- Docker Engine 24+ com Compose v2 (para a API em dev, o compose completo e o smoke).
- Navegadores do Playwright: `pnpm --dir web exec playwright install chromium` (E2E, componente
  e smoke usam Chromium; a verificação manual usa Safari e Chrome).

## 1. Subir em desenvolvimento

```bash
# Terminal 1 — API da feature 001 (raiz do repositório)
cp .env.example .env            # preencha JWT_SECRET (openssl rand -base64 48)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait postgres redis mailpit
docker compose -f docker-compose.yml -f docker-compose.dev.yml up migrate
pnpm install && pnpm dev:api    # http://localhost:3000 (/health, /docs)

# Terminal 2 — cliente web
cd web
pnpm install
pnpm dev                        # http://localhost:5173 ; /v1 é proxy para localhost:3000
```

Esperado: `http://localhost:5173/login` abre a tela de Login; `/` sem sessão redireciona para
`/login?redirect=%2F`. Cadastro cria conta, entra automaticamente e mostra o Dashboard com
`R$ 0,00`. `CORS_ORIGINS` pode ficar vazio (mesma origem via proxy). Se preferir a API em
container, `docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --wait api`
publica `127.0.0.1:3000` só pelo override de dev (o `docker-compose.yml` não publica a porta).

### Sincronizar a cópia do OpenAPI da 001 (fidelidade do mock)

```bash
cd web
pnpm contract:sync            # GET http://localhost:3000/docs/json → tests/contract/openapi-001.json
pnpm contract:sync --check    # só compara; sai com código ≠ 0 se a cópia divergir (usado no CI)
```

Esperado: arquivo normalizado (chaves ordenadas) e `git diff` vazio quando a API não mudou. O
CI sobe a API (`docker compose up -d --wait api`) e executa o `--check` antes dos testes; cópia
desatualizada **falha o pipeline**.

## 2. Qualidade estática

```bash
cd web
pnpm typecheck      # tsc --noEmit (strict, noUncheckedIndexedAccess, exactOptionalPropertyTypes)
pnpm lint           # ESLint 9 flat: typescript-eslint, react-hooks, jsx-a11y, check-file, camadas
pnpm format:check   # Prettier + prettier-plugin-tailwindcss
```

Esperado: 0 erros. O lint falha se `domain/` ou `application/` importar React/TanStack/Zustand,
se `interface/` importar `infrastructure/`, ou se um arquivo não estiver em kebab-case.

## 3. Testes

| Comando | O que roda | Requisitos | Esperado |
|---------|------------|------------|----------|
| `pnpm test:unit` | Vitest (Node): `src/domain/**`, `api-error-mapper`, schemas, **fixtures do MSW validadas contra `tests/contract/openapi-001.json`** (sucesso e `problem+json`) e teste complementar dos schemas do cliente | cópia do OpenAPI sincronizada | tudo verde; inclui `−1,239% → −1,24%`, `10,005` recusado, `1.000.000,00` exato, grade com lacunas, round-trip do parser; qualquer fixture fora do OpenAPI falha |
| `pnpm test:component` | Vitest Browser Mode (Chromium) + MSW: cada tela e bloco | Chromium do Playwright | tudo verde; cobre sucesso, vazio, cada `ApiError`, prévia → confirmação, duplo clique, expiração com prévia aberta (mutation pendente → `OutcomeUnknown`), 401 |
| `pnpm test:budget` | `vite build` + Vitest projeto `build`: `tests/build/bundle-budget.test.ts` | nada | chunk inicial (index.html + entry + imports estáticos) ≤ 220 kB gzip; `recharts` ausente do chunk inicial |
| `pnpm test:e2e` | `vite build` + `docker compose -f docker-compose.yml -f docker-compose.e2e.yml up --wait web` (nginx real servindo `web/dist`, sem API) + Playwright + `@msw/playwright` 0.7.0 + axe | Docker, Chromium | cenários das 9 user stories; 0 violações axe (360 px e 1280 px); "voltar"/segunda aba após Sair; SC-008 ≤ 2 s no perfil 150 ms RTT / 1,6 Mbps ↓ / 750 kbps ↑; cabeçalhos CSP/nosniff/Referrer-Policy presentes; **qualquer violação de CSP falha** |
| `pnpm test:smoke` | Playwright contra o compose completo com backend real, via `http://localhost:8080` | §4 no ar **e pré-requisito do `trustProxy` atendido** | cadastro → depósito → compra → posição → venda → extrato; 3 e-mails no Mailpit; 0 violações de CSP |
| `pnpm test` | unit + component + budget | | |

Relatórios: `web/playwright-report/` (HTML) e `web/test-results/` (traces em falha).

## 4. Validar no docker compose (produção local)

```bash
# raiz do repositório
docker compose up -d --build --wait      # api, worker, postgres, redis, mailpit, migrate e web
docker compose ps                        # web: healthy (porta 8080)
```

| Verificação | Comando / ação | Esperado |
|-------------|----------------|----------|
| SPA servida | `curl -sI http://localhost:8080/ \| grep -i cache-control` | `no-store` no `index.html` |
| Fallback de SPA | `curl -s -o /dev/null -w '%{http_code}' http://localhost:8080/extrato` | `200` (index.html) |
| Assets com cache longo | `curl -sI http://localhost:8080/assets/<arquivo>.js \| grep -i cache-control` | `public, immutable`, `max-age=31536000` |
| Proxy da API | `curl -s http://localhost:8080/v1/balance` | `401` `application/problem+json` (`unauthenticated`) |
| Porta da API não publicada | `curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/health \|\| echo "fechada"` | `fechada` (conexão recusada): só o nginx alcança a API |
| Cabeçalhos de segurança | `curl -sI http://localhost:8080/` | `Content-Security-Policy` com `script-src 'self'` e `frame-ancestors 'none'`; `X-Content-Type-Options: nosniff`; `Referrer-Policy: no-referrer` |
| Usuário não-root | `docker compose exec web id -u` | ≠ `0` |
| Fluxo completo | abrir `http://localhost:8080`, cadastrar, depositar, comprar, ver posição, vender, ver extrato | valores iguais aos do Mailpit (`http://localhost:8025`) e do `GET /v1/statement` |
| Smoke automatizado | `cd web && pnpm test:smoke` | verde |

### Pré-requisito obrigatório antes do smoke e da entrega: `trustProxy` na 001

A API da 001, como está, não confia no proxy (research.md §15): todas as requisições via `web`
chegam com o IP do nginx e os limites de 120 req/min e 10 req/min (login/cadastro) seriam
**compartilhados por todos os usuários**. A correção é feita antes, pelo fluxo de bugfix da
001 (`TRUST_PROXY` = IP/CIDR do nginx, nunca `true`; número de hops não funciona no Fastify 5,
que o trata como "não confiar"). No compose, `TRUST_PROXY=10.203.0.10`, o IP fixo do `web` na
rede `10.203.0.0/24` (`.specify/bugs/trust-proxy`). Verifique antes de rodar o smoke:

```bash
grep -n TRUST_PROXY .env.example src/shared/infrastructure/config/env.ts   # variável existe
docker compose exec api sh -c 'env | grep TRUST_PROXY'                       # definida no container
# faça 2 requisições pelo nginx e confira a chave do rate limit pelo IP real do cliente:
# (requisições sem token a /v1/balance são recusadas antes do rate limit e não geram chave)
for i in 1 2; do curl -s -o /dev/null -X POST -H 'content-type: application/json' \
  -d '{"email":"x@example.com","password":"senha-errada"}' http://localhost:8080/v1/auth/login; done
docker compose exec redis redis-cli --scan --pattern 'rate-limit:*'
```

Esperado: a chave contém o IP da sua máquina na rede do Docker (ex.:
`rate-limit:POST/v1/auth/login-192.168.65.1`; a chave global de rotas autenticadas é
`rate-limit:192.168.65.1`),
**não** o IP do container `web`. Se o `TRUST_PROXY` não existir ou a chave for a do nginx, o
smoke e a entrega **não devem prosseguir**. Não altere `RATE_LIMIT_*` para contornar.

Para desligar: `docker compose down` (`-v` apaga os dados).

## 5. Checklist manual de acessibilidade (SC-007)

Executar nas 9 telas (Login, Cadastro, Dashboard, Depósito, Compra, Venda, Posição, Extrato,
Mercado), em 360 px e em desktop, com zoom 200 %.

### Teclado (Chrome e Safari)

- [ ] `Tab`/`Shift+Tab` percorrem todos os controles na ordem visual; nada fica inacessível.
- [ ] Foco sempre visível (anel de foco com contraste ≥ 3:1), inclusive em links do menu e
      nas linhas das tabelas.
- [ ] Menu compacto (< 768 px) abre com `Enter`/`Espaço`, navega com setas, fecha com `Esc`.
- [ ] Diálogo de prévia: foco entra no diálogo, `Esc` cancela, `Tab` não escapa, foco volta ao
      botão de origem ao fechar.
- [ ] Gráfico: `Tab` foca o gráfico, setas percorrem os pontos e o tooltip acompanha;
      "ver como tabela" alterna e devolve o foco ao controle.
- [ ] `DateField` do extrato: segmentos dia/mês/ano navegáveis com setas; erro de formato
      anunciado.
- [ ] Nenhuma armadilha de foco; nenhuma ação exige mouse.

### Leitor de tela — NVDA (Windows, Chrome) e VoiceOver (macOS, Safari)

- [ ] Título da página muda a cada tela e é anunciado.
- [ ] Campos: rótulo, obrigatoriedade e erro anunciados (`aria-describedby`); erro de campo ao
      submeter move o foco para o primeiro campo inválido.
- [ ] Mensagem genérica de credenciais inválidas anunciada (`role="alert"`) sem citar campo.
- [ ] Saldo do cabeçalho: valor anunciado em `aria-live="polite"` após operação; estado
      "desatualizado" anunciado como texto.
- [ ] Cotação: estado "atual às HH:mm" / "desatualizada" / "indisponível" é texto, não só cor.
- [ ] Variação: "alta", "queda" ou "estável" lido junto do percentual.
- [ ] Prévia: diálogo anunciado com nome e descrição; estimativa anunciada como "estimativa,
      não vinculante"; atualização automática da cotação não rouba o foco.
- [ ] Resultado da operação anunciado uma vez (`role="status"`), sem repetição a cada render.
- [ ] Tabela do gráfico: cabeçalhos de coluna lidos; linhas de lacuna lidas como "Sem registro
      entre HH:mm e HH:mm".
- [ ] Extrato e Posição: tabelas com cabeçalho; "—" lido como "não se aplica".
- [ ] Bloco em erro: mensagem anunciada e botão "Tentar de novo" nomeado com o bloco
      (ex.: "Tentar de novo: volume do dia").
- [ ] Expiração de sessão com prévia aberta: diálogo fecha, aviso "Sua sessão expirou" é
      anunciado na tela de Login.

### Visual

- [ ] Sem rolagem horizontal em 360 px, 768 px e 1280 px, com e sem zoom 200 %.
- [ ] Saldo e "Sair" visíveis em 360 px sem abrir o menu.
- [ ] Contraste de texto ≥ 4,5:1 e de componentes ≥ 3:1 (tokens do `@theme`); conferir com a
      extensão axe DevTools.
- [ ] Nenhuma informação só por cor (badges com texto; linhas do gráfico com legenda e estilo
      distintos).

Registrar o resultado (data, SO, navegador, leitor de tela, tela, item, ok/falha) em
`specs/002-frontend-web/checklists/a11y-manual.md` quando executado.

## 6. Critérios de aceite rápidos

| SC | Como verificar |
|----|----------------|
| SC-003 / SC-011 | `pnpm test:unit` (estimativas e variação) + `pnpm test:component` (resultado = resposta do MSW) |
| SC-004 | testes de duplo clique, `OutcomeUnknown` e expiração durante mutation (component + e2e) |
| SC-005 | teste de componente que percorre todos os `ApiError.kind` e exige mensagem não vazia sem `type`/`status`/`requestId` |
| SC-006 / SC-007 | `pnpm test:e2e` (axe + viewport 360) e checklist §5 |
| SC-008 | `pnpm test:budget` (orçamento ≤ 220 kB gzip) + `pnpm test:e2e --grep @perf` (150 ms RTT / 1,6 Mbps contra o nginx do compose) |
| CSP | `pnpm test:e2e --grep @security` + fixture global que falha qualquer teste E2E/smoke com violação de CSP |
| Fidelidade do mock | `pnpm contract:sync --check` + `pnpm test:unit` (fixtures vs OpenAPI da 001) |
| SC-009 | `pnpm test:e2e --grep @session` (sessionStorage vazio, "voltar", segunda aba) |
| SC-010 | teste de componente com timers falsos: 10 min → ≥ 9 chamadas a `GET /v1/quotes/current` |
