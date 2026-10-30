# Contrato do cliente de API (portas da aplicação)

**Feature**: [spec.md](../spec.md) | **Modelo**: [data-model.md](../data-model.md) |
**Contrato consumido**: [001 › http-api.md](../../001-bitcoin-investment-api/contracts/http-api.md)

As portas abaixo são definidas em `src/application/ports/` e implementadas em
`src/infrastructure/gateways/`. Telas e hooks só conhecem as portas (Princípio I). Toda
operação devolve `Promise<Result<T, ApiError>>`; nenhuma lança exceção (Princípio III). Os
tipos `Money`, `BitcoinAmount`, `Instant`, `CivilDate` são os de [data-model.md](../data-model.md).

## Cobertura: os 11 endpoints de negócio da 001

| # | Endpoint da 001 | Porta.método | Usado por |
|---|-----------------|--------------|-----------|
| 1 | `POST /v1/accounts` | `AuthGateway.register` | Cadastro |
| 2 | `POST /v1/auth/login` | `AuthGateway.login` | Login, `registerAndLogin` |
| 3 | `POST /v1/deposits` | `WalletGateway.deposit` | Depósito |
| 4 | `GET /v1/balance` | `WalletGateway.getBalance` | cabeçalho (todas as telas), Compra |
| 5 | `GET /v1/quotes/current` | `QuoteGateway.getCurrent` | Dashboard, Compra, Venda, Posição, Mercado |
| 6 | `GET /v1/quotes/history` | `QuoteGateway.getHistory` | Dashboard, Mercado |
| 7 | `POST /v1/purchases` | `InvestmentGateway.purchase` | Compra |
| 8 | `POST /v1/redemptions` | `InvestmentGateway.redeem` | Venda |
| 9 | `GET /v1/investments` | `InvestmentGateway.listPositions` | Dashboard, Venda, Posição |
| 10 | `GET /v1/volume/daily` | `InvestmentGateway.getDailyVolume` | Dashboard, Mercado |
| 11 | `GET /v1/statement` | `StatementGateway.list` | Dashboard (últimas 5), Extrato |

`GET /health` e `/docs*` não são consumidos pelo cliente (operacionais; `/docs/json` é lido
apenas pelo script `contract:sync` dos testes).

## Portas

### `AuthGateway`

| Método | Endpoint da 001 | Sucesso | Erros possíveis |
|--------|-----------------|---------|-----------------|
| `register({ name, email, password })` | `POST /v1/accounts` → 201 | `{ id, name, email, createdAt: Instant }` | `ValidationFailed`, `EmailAlreadyRegistered`, `RateLimited`, comuns* |
| `login({ email, password })` | `POST /v1/auth/login` → 200 | `{ token, expiresInSeconds }` (`tokenType` validado como `"Bearer"`) | `ValidationFailed`, `InvalidCredentials`, `RateLimited`, comuns* |

`*` comuns = `InternalError`, `NetworkError`, `Timeout`, `ContractViolation`. `register` e
`login` não enviam `Authorization`.

### `WalletGateway`

| Método | Endpoint | Sucesso | Erros |
|--------|----------|---------|-------|
| `getBalance()` | `GET /v1/balance` → 200 | `{ balance: Money }` | `Unauthenticated`, `RateLimited`, comuns |
| `deposit({ amount: Money })` | `POST /v1/deposits` (`{ amount: amount.toDecimalString() }`) → 201 | `DepositResult` | `InvalidAmount`, `Unauthenticated`, `RateLimited`, `InternalError`, **`OutcomeUnknown`** (no lugar de `NetworkError`/`Timeout`), `ContractViolation` |

### `QuoteGateway`

| Método | Endpoint | Sucesso | Erros |
|--------|----------|---------|-------|
| `getCurrent()` | `GET /v1/quotes/current` → 200 | `Quote { buyPrice, sellPrice, quotedAt }` | `QuoteUnavailable { retryAfterSeconds }`, `Unauthenticated`, `RateLimited`, comuns |
| `getHistory()` | `GET /v1/quotes/history` → 200 | `HistoryPoint[]` (ascendente; lista vazia válida) | `Unauthenticated`, `RateLimited`, comuns |

### `InvestmentGateway`

| Método | Endpoint | Sucesso | Erros |
|--------|----------|---------|-------|
| `purchase({ amount })` | `POST /v1/purchases` → 201 | `PurchaseResult` | `InvalidAmount`, `InsufficientBalance`, `QuoteUnavailable`, `Unauthenticated`, `RateLimited`, `InternalError`, **`OutcomeUnknown`**, `ContractViolation` |
| `redeem({ amount })` | `POST /v1/redemptions` → 201 | `RedemptionResult` (`reinvestment` pode ser `null`) | `InvalidAmount`, `RedemptionExceedsAvailable`, `QuoteUnavailable`, `Unauthenticated`, `RateLimited`, `InternalError`, **`OutcomeUnknown`**, `ContractViolation` |
| `listPositions()` | `GET /v1/investments` → 200 | `Position { investments[], quote }` | `QuoteUnavailable`, `Unauthenticated`, `RateLimited`, comuns |
| `getDailyVolume()` | `GET /v1/volume/daily` → 200 | `DailyVolume` | `Unauthenticated`, `RateLimited`, comuns |

### `StatementGateway`

| Método | Endpoint | Sucesso | Erros |
|--------|----------|---------|-------|
| `list({ from?, to? })` | `GET /v1/statement?from=&to=` (parâmetros omitidos quando ausentes) → 200 | `Statement { from, to, entries[] }` | `InvalidDateRange`, `Unauthenticated`, `RateLimited`, comuns |

### `SessionStorage` (dispositivo)

| Método | Implementação | Observação |
|--------|---------------|------------|
| `load(): StoredSession \| null` | `sessionStorage.getItem('session')` + schema Zod; inválido → `null` e remoção | nunca lança |
| `save(session)` | `sessionStorage.setItem` | falha (quota/privado) → `Result` com `StorageUnavailable`; a sessão segue só em memória |
| `clear()` | `sessionStorage.removeItem` | idempotente |

### `SessionBroadcast` (entre abas)

| Método | Implementação | Observação |
|--------|---------------|------------|
| `publish({ type: 'logout' })` | `BroadcastChannel('session')` | sem payload sensível |
| `subscribe(handler): unsubscribe` | `onmessage` | mensagens fora do schema são ignoradas |

### Caso de uso `registerAndLogin`

Único caso de uso com orquestração real (`src/application/use-cases/register-and-login.ts`):
`register` → em sucesso, `login` com as mesmas credenciais → `ok({ session })`. Se `register`
falha: `err(registerError)`. Se `login` falha após cadastro: `err({ kind:
'LoginAfterRegisterFailed', cause })` — a interface leva ao Login com `reason=account-created`
(FR-004 e decisão do plano). A senha não é retida após a chamada.

---

## Cliente HTTP (`src/infrastructure/http/`)

- Base URL relativa `/v1` (mesma origem em dev via proxy do Vite e em produção via nginx).
- Headers: `Accept: application/json, application/problem+json`; `Content-Type:
  application/json` em POST; `Authorization: Bearer <token>` quando `getToken()` devolve token;
  `x-request-id` gerado por `crypto.randomUUID()` (correlação; nunca exibido).
- `AbortSignal.timeout(15_000)` por requisição.
- **Antes de cada requisição autenticada**, `result-bridge.ts` chama
  `sessionController.ensureActive()`; se a sessão já expirou pelo prazo conhecido, o fluxo de
  expiração é disparado e a operação devolve `Unauthenticated` **sem tocar a rede** (o
  cliente HTTP nunca envia um token sabidamente expirado).
- Decodificação: status esperado → `schema.safeParse(body)`; falha → `ContractViolation`.
  Status de erro com `Content-Type: application/problem+json` → `problemDetails.safeParse` →
  mapeamento por sufixo de `type`. Problem com `type: "about:blank"` ou sufixo desconhecido,
  ou status inesperado sem problem+json → `ContractViolation`.
- `Retry-After` (segundos inteiros) lido para `RateLimited` (default 60) e `QuoteUnavailable`
  (default 10).
- Exceções capturadas: `AbortError`/`TimeoutError` → `Timeout`; `TypeError` de `fetch` →
  `NetworkError`; demais → `ContractViolation { reason: 'unexpected' }`.

### Schemas Zod de resposta (`src/infrastructure/schemas/`)

| Arquivo | Schemas | Primitivos |
|---------|---------|------------|
| `primitives.ts` | `moneyString` (`^\d+\.\d{2}$` → `Money`), `btcString` (`^\d+\.\d{8}$` → `BitcoinAmount`), `percentString` (`^-?\d+\.\d{2}$`), `instant` (`z.iso.datetime` → `Date`), `civilDate` (`z.iso.date`) | — |
| `problem.ts` | `problemDetails` (idêntico ao do backend: `type`, `title`, `status`, `detail?`, `instance`, `requestId`, `errors?`, `.loose()`) | |
| `accounts.ts` | `registerResponse`, `loginResponse` | |
| `wallet.ts` | `balanceResponse`, `depositResponse` | |
| `quotes.ts` | `currentQuoteResponse`, `quoteHistoryResponse` (`points` com `slotAt` múltiplo de 10 min — validado por `refine`) | |
| `investments.ts` | `purchaseResponse`, `redemptionResponse` (`reinvestment: schema \| null`), `positionsResponse`, `dailyVolumeResponse` | |
| `statement.ts` | `statementResponse` (`type: z.enum([...])`, `btcAmount`/`price` `nullable`) | |

Esses schemas servem à decodificação em runtime (`ContractViolation` quando a API foge do
contrato). A **fidelidade do mock** não é verificada por eles: `tests/contract/fixtures.contract.test.ts`
valida cada fixture do MSW (sucesso e `problem+json`) contra a cópia do OpenAPI da 001 em
`tests/contract/openapi-001.json` (sincronizada por `pnpm contract:sync`; CI falha se
desatualizada). O teste complementar `client-schemas.contract.test.ts` garante que toda fixture
válida pelo OpenAPI também é aceita por estes schemas.

---

## Tabela: problem type → `ApiError` → mensagem pt-BR

Mensagens em `src/interface/errors/api-error-messages.ts`; nenhuma inclui `detail`, `requestId`,
status, URL ou token (FR-059). `{n}` = `retryAfterSeconds`.

| Sufixo de `type` (001) | Status | `ApiError.kind` | Retry automático | Mensagem pt-BR (padrão) | Onde aparece |
|------------------------|--------|-----------------|------------------|-------------------------|--------------|
| `validation-failed` | 400 | `ValidationFailed { fields }` | não | por campo: `errors[].field` → mensagem do campo (`name`: "Informe um nome com até 120 caracteres"; `email`: "Informe um e-mail válido"; `password`: "A senha deve ter entre 8 e 128 caracteres"; campo desconhecido: "Verifique os dados informados") | junto ao campo (Cadastro/Login) |
| `invalid-amount` | 400 | `InvalidAmount` | não | Depósito/Venda: "Informe um valor maior que zero com até 2 casas decimais"; Compra (formato já validado): "Valor pequeno demais para comprar ao menos 0,00000001 BTC nesta cotação" | junto ao campo |
| `invalid-date-range` | 400 | `InvalidDateRange` | não | "Intervalo inválido: a data inicial não pode ser depois da final e o período não pode passar de 366 dias" | junto ao filtro, lista anterior mantida |
| `invalid-credentials` | 401 | `InvalidCredentials` | não | "E-mail ou senha incorretos" (única, sem campo) | Login |
| `unauthenticated` | 401 | `Unauthenticated` | não | (não exibida como erro de bloco) → fluxo de expiração: "Sua sessão expirou. Entre novamente para continuar." | Login (`reason=expired`) |
| `not-found` | 404 | `NotFound` | não | "Não foi possível encontrar o que você pediu" | genérica |
| `email-already-registered` | 409 | `EmailAlreadyRegistered` | não | "Este e-mail já está cadastrado. [Entrar]" | Cadastro, com atalho para Login |
| `insufficient-balance` | 422 | `InsufficientBalance` | não | "Saldo insuficiente para esta compra" | Compra |
| `redemption-exceeds-available` | 422 | `RedemptionExceedsAvailable` | não | "O valor pedido é maior que o disponível para resgate" | Venda |
| `rate-limited` | 429 | `RateLimited { retryAfterSeconds }` | não | "Muitas tentativas. Aguarde {n} segundos e tente de novo." | qualquer tela (FR-006) |
| `quote-unavailable` | 503 | `QuoteUnavailable { retryAfterSeconds }` | 1× | "Cotação indisponível no momento. [Tentar de novo]" | blocos dependentes de cotação |
| `internal-error` | 500 | `InternalError` | 1× | "Algo deu errado do nosso lado. [Tentar de novo]" | genérica |
| — (fetch falhou) | — | `NetworkError` | 1× (queries) | "Sem conexão. Verifique sua internet e tente de novo." | genérica |
| — (15 s) | — | `Timeout` | 1× (queries) | "O servidor demorou para responder. [Tentar de novo]" | genérica |
| — (POST financeiro sem resposta, ou mutation financeira pendente no instante da expiração da sessão) | — | `OutcomeUnknown` | nunca | "Não foi possível confirmar se a operação foi concluída. Confira seu saldo e o extrato antes de tentar de novo." (após expiração: exibida na tela de origem após o novo login, via `notice=verify-operation`) | Depósito/Compra/Venda |
| — (resposta fora do contrato) | — | `ContractViolation { reason }` | não | "Recebemos uma resposta inesperada. [Tentar de novo]" | genérica |

Regras de exibição:

- Erros de campo (`ValidationFailed`, `InvalidAmount`, `InvalidDateRange`) são anunciados por
  `aria-describedby` + `aria-invalid` no campo (RAC `FieldError`) e por `role="alert"` no
  resumo do formulário.
- Erros de bloco usam `role="status"` (informativo) ou `role="alert"` (falha) com botão
  "Tentar de novo" que refaz **apenas** a query daquele bloco.
- `RateLimited` em mutation: o botão volta a habilitar; nenhum reenvio automático.
- `Unauthenticated` nunca é exibido no lugar; dispara o fluxo de sessão.
