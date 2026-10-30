# Contrato de rotas do cliente web

**Feature**: [spec.md](../spec.md) | **Plan**: [plan.md](../plan.md) | **Research**: [research.md](../research.md) §6, §12

Rotas definidas em código (`src/interface/router/`), TanStack Router 1.x, sem geração de
árvore. URLs são visíveis ao cliente e por isso em português sem acentos (exceto `/login`,
convenção já adotada na spec). Nenhum identificador, token ou valor digitado entra em URL.

## Árvore de rotas

```text
rootRoute (providers, layout vazio, NotFound → página "não encontrada" com link para /)
├── /login                       público   lazy  LoginScreen
├── /cadastro                    público   lazy  RegisterScreen
└── authenticatedLayout (pathless, beforeLoad = requireSession, AppShell: cabeçalho + menu)
    ├── /                        protegido lazy  DashboardScreen
    ├── /deposito                protegido lazy  DepositScreen
    ├── /compra                  protegido lazy  BuyScreen
    ├── /venda                   protegido lazy  SellScreen
    ├── /posicao                 protegido lazy  PositionsScreen
    ├── /extrato                 protegido lazy  StatementScreen
    └── /mercado                 protegido lazy  MarketScreen (Recharts em chunk próprio)
```

`PROTECTED_PATHS = ['/', '/deposito', '/compra', '/venda', '/posicao', '/extrato', '/mercado'] as const`
é a única lista de destinos válidos para `redirect`.

## Search params (validados por Zod em `validateSearch`)

| Rota | Param | Schema | Semântica |
|------|-------|--------|-----------|
| `/login` | `redirect` | `z.enum(PROTECTED_PATHS).catch('/')` | destino pós-login; valor inválido → `/` (previne open redirect). Só `pathname`; search/hash do destino são descartados |
| `/login` | `reason` | `z.enum(['expired', 'expired-during-operation', 'account-created']).optional().catch(undefined)` | mensagem exibida acima do formulário |
| `/extrato` | `from`, `to` | `z.iso.date().optional().catch(undefined)` cada | filtro enviado à API sem conversão; ausentes = padrão da API (90 dias) |
| `/deposito`, `/compra`, `/venda` | `notice` | `z.literal('verify-operation').optional().catch(undefined)` | após login com `reason=expired-during-operation`: exibe "Confira saldo e extrato antes de tentar de novo" |

Qualquer outro search param é ignorado (`strict: false`) e removido na navegação seguinte.

## Proteção (`beforeLoad`)

```text
requireSession(ctx):
  session = sessionStore.getState()
  if !session.token or isExpired(session.expiresAt, now):
      sessionStore.clear(); queryClient.clear()
      throw redirect({ to: '/login', search: { redirect: pathnameOf(ctx.location) }, replace: true })

publicOnly (login, cadastro):
  if session válida: throw redirect({ to: search.redirect ?? '/', replace: true })
```

- `pathnameOf` devolve apenas `location.pathname`; se não pertencer a `PROTECTED_PATHS`,
  devolve `/`.
- O layout autenticado também assina `router.subscribe('onResolved')` para invalidar
  `['balance']` a cada navegação (FR-013) e registra o timer de expiração (FR-008).

## Fluxos de redirecionamento

| Evento | Navegação | Observações |
|--------|-----------|-------------|
| Login ok | `navigate({ to: search.redirect ?? '/', search: reason === 'expired-during-operation' && destino ∈ {/deposito,/compra,/venda} ? { notice: 'verify-operation' } : {}, replace: true })` | `replace` evita voltar ao Login |
| Cadastro ok + login automático ok | `navigate({ to: '/', replace: true })` | FR-004 |
| Cadastro ok + login automático falhou | `navigate({ to: '/login', search: { reason: 'account-created' }, replace: true })` | mensagem "Conta criada. Entre para continuar." |
| Expiração pelo timer | `navigate({ to: '/login', search: { reason: 'expired' \| 'expired-during-operation', redirect: pathname atual }, replace: true })` | fecha diálogos ao desmontar o layout; `queryClient.clear()` antes |
| 401 `Unauthenticated` de qualquer query/mutation | idem ao timer | `reason = expired-during-operation` se a origem foi uma mutation financeira |
| "Sair" | `navigate({ to: '/login', replace: true })` sem `redirect` | `sessionStore.clear()`, `queryClient.clear()`, `broadcast.publish({ type: 'logout' })` |
| Mensagem `logout` de outra aba | idem a "Sair" (sem republicar) | FR-060 |
| `pageshow` com `persisted` (bfcache) ou `visibilitychange` → visível | re-executa `requireSession`; se inválida, idem à expiração | cobre "voltar" após "Sair" |
| Rota inexistente | `NotFoundScreen` com link para `/` (autenticado) ou `/login` | sem dados |
| Erro de renderização/carregamento em uma rota | `errorComponent` da rota (dentro do shell) ou da raiz | "Tentar de novo" refaz a rota; nunca tela em branco (FR-058) |
| `/login` ou `/cadastro` com sessão válida | redireciona para `search.redirect ?? '/'` | |

## Carregamento

- Todas as telas usam `lazyRouteComponent(() => import('../screens/.../x-screen'))` com
  `pendingComponent` (esqueleto acessível, `aria-busy`).
- **`errorComponent` na rota raiz e em cada rota** (FR-058): o de cada rota
  (`RouteErrorScreen`) mostra mensagem genérica em pt-BR, sem detalhes técnicos, dentro do
  `AppShell` (saldo e "Sair" continuam visíveis) e um botão "Tentar de novo" que chama
  `router.invalidate()` + `reset()` do erro; o da raiz (`RootErrorScreen`) é a última barreira
  para falhas fora do layout (ex.: chunk que não carregou, erro no próprio shell) e oferece
  "Recarregar" e link para `/login`. Nenhum dos dois exibe `error.message`.
- O `AppShell` (cabeçalho com saldo e "Sair", menu com as 7 telas) faz parte do chunk inicial;
  Recharts é importado só pelo bloco de gráfico (Dashboard) e pela tela Mercado via `React.lazy`.
- `defaultPreload: 'intent'` para pré-carregar o chunk da rota ao focar/hover do link do menu.

## Menu e cabeçalho (todas as rotas protegidas)

- Menu: `nav` com `aria-label="Principal"`; em ≥ 768 px, links horizontais; em < 768 px,
  `Menu` do RAC acionado por botão "Menu" (saldo e "Sair" permanecem fora do menu, sempre
  visíveis, FR-012/FR-063).
- Cabeçalho: saldo (`role="status"`, `aria-live="polite"`, estados: valor | "desatualizado
  (último: R$ x)" + tentar de novo | "carregando") e botão "Sair".
- Link ativo com `aria-current="page"`.
