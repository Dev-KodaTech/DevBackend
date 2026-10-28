# HTTP API Contract

**Feature**: [spec.md](../spec.md) | **Data model**: [data-model.md](../data-model.md)

Fonte da verdade em runtime: schemas Zod de `src/modules/*/interface/http/`, publicados como
OpenAPI 3.1 em `GET /docs/json` (UI em `/docs`). Este documento é o contrato de design; um
teste de contrato garante que cada rota abaixo existe no OpenAPI gerado com os mesmos
status codes.

## Convenções

- Base path: `/v1`. JSON UTF-8. Erros: `application/problem+json` (RFC 9457).
- Autenticação: `Authorization: Bearer <accessToken>` em todas as rotas, exceto
  `POST /v1/accounts`, `POST /v1/auth/login`, `GET /health` e `/docs*`.
- Valores monetários: **string** decimal com 2 casas (`"1500.00"`). Entrada: regex
  `^(0|[1-9]\d{0,14})(\.\d{1,2})?$`, diferente de zero.
- Quantidades de BTC: **string** com 8 casas (`"0.00100000"`).
- Preços de BTC: **string** em reais com 2 casas (`"432868.00"`).
- Percentuais: **string** com 2 casas e sinal opcional (`"-1.00"`, `"10.00"`).
- Instantes: ISO 8601 em UTC (`"2026-10-27T13:20:00.000Z"`). Datas civis: `YYYY-MM-DD`,
  interpretadas em `America/Sao_Paulo`.
- `x-request-id` aceito na requisição e devolvido na resposta.
- Toda rota pode retornar `429 rate-limited` e `500 internal-error`.

---

## Contas

### `POST /v1/accounts` — cadastro (US1, FR-001 a FR-004)

Request:
```json
{ "name": "Ana Souza", "email": "ana@example.com", "password": "s3nh4-forte" }
```
- `name`: 1–120 caracteres após trim. `email`: formato válido, normalizado para lowercase.
  `password`: 8–128 caracteres.

`201 Created`:
```json
{ "id": "0192f0c4-...", "name": "Ana Souza", "email": "ana@example.com",
  "createdAt": "2026-10-27T13:00:00.000Z" }
```
Erros: `400 validation-failed`, `409 email-already-registered`, `429` (limite rígido).

### `POST /v1/auth/login` — login (US1, FR-005, FR-006)

Request: `{ "email": "ana@example.com", "password": "s3nh4-forte" }`

`200 OK`:
```json
{ "accessToken": "eyJ...", "tokenType": "Bearer", "expiresIn": 3600 }
```
Erros: `400 validation-failed`, `401 invalid-credentials` (idêntico para e-mail inexistente e
senha errada), `429` (limite rígido).

---

## Carteira

### `POST /v1/deposits` — depósito (US2, FR-009 a FR-011)

Request: `{ "amount": "100.00" }`

`201 Created`:
```json
{ "id": "<ledgerEntryId>", "amount": "100.00", "balance": "150.00",
  "occurredAt": "2026-10-27T13:05:00.000Z" }
```
Erros: `400 invalid-amount`, `401 unauthenticated`. Efeito colateral: job
`deposit-confirmation` (ver [jobs.md](./jobs.md)).

### `GET /v1/balance` — saldo (US3, FR-012)

`200 OK`: `{ "balance": "150.00" }`

Erros: `401 unauthenticated`.

---

## Cotações

### `GET /v1/quotes/current` — cotação atual (US4, FR-014, FR-018)

`200 OK`:
```json
{ "buyPrice": "432868.00", "sellPrice": "432869.00",
  "quotedAt": "2026-10-27T13:09:16.000Z" }
```
- `buyPrice`: cotação de compra (plataforma compra do cliente; usada no resgate e na posição).
- `sellPrice`: cotação de venda (plataforma vende ao cliente; usada na compra).

Erros: `401 unauthenticated`, `503 quote-unavailable` (com `Retry-After: 10`).

### `GET /v1/quotes/history` — últimas 24 h (US10, FR-016)

`200 OK`:
```json
{ "points": [
    { "slotAt": "2026-10-26T13:20:00.000Z", "buyPrice": "430100.00", "sellPrice": "430101.00" },
    { "slotAt": "2026-10-26T13:30:00.000Z", "buyPrice": "430250.00", "sellPrice": "430251.00" }
] }
```
- No máximo 144 pontos, ordem cronológica ascendente, `slotAt` múltiplo de 10 min; slots sem
  registro são omitidos. Lista vazia é válida.

Erros: `401 unauthenticated`.

---

## Investimentos

### `POST /v1/purchases` — compra (US5, FR-019 a FR-023)

Request: `{ "amount": "500.00" }`

`201 Created`:
```json
{ "investmentId": "0192f0c5-...", "amountInvested": "500.00", "btcAmount": "0.00100000",
  "price": "500000.00", "purchasedAt": "2026-10-27T13:10:00.000Z", "balance": "500.00" }
```
Erros: `400 invalid-amount` (formato, ou menos de 1 satoshi), `401 unauthenticated`,
`422 insufficient-balance`, `503 quote-unavailable`. Efeito colateral em sucesso: job
`purchase-confirmation`.

### `POST /v1/redemptions` — resgate (US7, FR-026 a FR-032)

Request: `{ "amount": "200.00" }`

`201 Created`:
```json
{ "redemptionId": "<operationId>", "amountRedeemed": "200.00", "btcSold": "0.00040000",
  "price": "500000.00", "occurredAt": "2026-10-27T13:15:00.000Z", "balance": "800.00",
  "closedInvestmentIds": ["0192f0c5-..."],
  "reinvestment": { "investmentId": "0192f0c6-...", "btcAmount": "0.00060000",
                    "amountInvested": "240.00", "price": "400000.00",
                    "purchasedAt": "2026-10-20T10:00:00.000Z" } }
```
- `reinvestment` é `null` quando não houve liquidação parcial.

Erros: `400 invalid-amount`, `401 unauthenticated`, `422 redemption-exceeds-available`,
`503 quote-unavailable`. Efeito colateral em sucesso: job `redemption-confirmation`.

### `GET /v1/investments` — posição (US6, FR-024, FR-025)

`200 OK`:
```json
{ "investments": [
    { "id": "0192f0c6-...", "purchasedAt": "2026-10-20T10:00:00.000Z",
      "amountInvested": "240.00", "btcAmount": "0.00060000", "purchasePrice": "400000.00",
      "priceVariationPercent": "25.00", "currentGrossValue": "300.00" }
  ],
  "quote": { "buyPrice": "500000.00", "quotedAt": "2026-10-27T13:15:00.000Z" } }
```
- Apenas investimentos `ACTIVE`, ordenados por posição FIFO (mais antigo primeiro).
  Lista vazia é válida.

Erros: `401 unauthenticated`, `503 quote-unavailable`.

### `GET /v1/volume/daily` — volume do dia (US9, FR-036)

`200 OK`:
```json
{ "date": "2026-10-27", "btcBought": "0.00300000", "btcSold": "0.00050000" }
```
- Agregado de todas as contas no dia corrente em `America/Sao_Paulo`; reinvestimentos não
  contam. Nenhum dado individual é exposto.

Erros: `401 unauthenticated`.

---

## Extrato

### `GET /v1/statement?from=YYYY-MM-DD&to=YYYY-MM-DD` — extrato (US8, FR-033 a FR-035)

Ambos os parâmetros são opcionais e independentes (regras em
[data-model.md › Extrato](../data-model.md#extrato-fr-033-a-fr-035)).

`200 OK`:
```json
{ "from": "2026-07-30", "to": "2026-10-27",
  "entries": [
    { "id": "...", "type": "DEPOSIT", "amount": "1000.00", "btcAmount": null, "price": null,
      "occurredAt": "2026-10-20T09:00:00.000Z" },
    { "id": "...", "type": "PURCHASE", "amount": "400.00", "btcAmount": "0.00100000",
      "price": "400000.00", "occurredAt": "2026-10-20T10:00:00.000Z" },
    { "id": "...", "type": "REDEMPTION", "amount": "200.00", "btcAmount": "0.00040000",
      "price": "500000.00", "occurredAt": "2026-10-27T13:15:00.000Z" },
    { "id": "...", "type": "REINVESTMENT", "amount": "240.00", "btcAmount": "0.00060000",
      "price": "400000.00", "occurredAt": "2026-10-27T13:15:00.000Z" }
  ] }
```
- `type` ∈ `DEPOSIT | PURCHASE | REDEMPTION | REINVESTMENT`; ordem `occurredAt` ascendente;
  sem paginação.

Erros: `400 invalid-date-range` (data malformada, início > fim ou intervalo > 366 dias),
`401 unauthenticated`.

---

## Operacional

### `GET /health`

`200 OK` `{ "status": "ok" }` quando PostgreSQL e Redis respondem; caso contrário `503`
`{ "status": "degraded", "checks": { "database": "down", "redis": "ok" } }`. Sem autenticação
e sem rate limit.

---

## Erros

Corpo padrão:
```json
{ "type": "https://bitcoin-invest.example/problems/insufficient-balance",
  "title": "Insufficient balance",
  "status": 422,
  "detail": "The requested amount exceeds the available balance.",
  "instance": "/v1/purchases",
  "requestId": "6f1c..." }
```
`validation-failed` acrescenta `"errors": [{ "field": "email", "message": "..." }]`.
Nunca inclui stack trace, SQL ou mensagem de biblioteca.

| `kind` (domínio/aplicação) | `type` (sufixo) | Status | Quando |
|----------------------------|-----------------|--------|--------|
| `ValidationFailed` | `validation-failed` | 400 | corpo/parâmetro malformado ou JSON inválido (exceto `amount`, `from`, `to`); outros erros 4xx do framework (ex.: 413, 415) mantêm o próprio status, com `type: "about:blank"` e `title` igual à frase HTTP do status (ex.: "Unsupported Media Type") (RFC 9457 §4.2.1) |
| `InvalidAmount` | `invalid-amount` | 400 | `amount` malformado, zero, negativo, > 2 casas, ou compra < 1 satoshi |
| `InvalidDateRange` | `invalid-date-range` | 400 | data malformada, início > fim, > 366 dias |
| `InvalidCredentials` | `invalid-credentials` | 401 | login com e-mail inexistente ou senha errada |
| `Unauthenticated` | `unauthenticated` | 401 | token ausente, malformado, adulterado, expirado ou de conta inexistente (`WWW-Authenticate: Bearer`) |
| `NotFound` | `not-found` | 404 | rota inexistente |
| `EmailAlreadyRegistered` | `email-already-registered` | 409 | e-mail já cadastrado (case-insensitive) |
| `InsufficientBalance` | `insufficient-balance` | 422 | compra acima do saldo |
| `RedemptionExceedsAvailable` | `redemption-exceeds-available` | 422 | resgate acima do valor atual total |
| `RateLimited` | `rate-limited` | 429 | limite excedido (`Retry-After`) |
| `QuoteUnavailable` | `quote-unavailable` | 503 | fonte indisponível e sem cotação ≤ 60 s (`Retry-After`) |
| `PersistenceFailure`, `Unexpected` | `internal-error` | 500 | falha de infraestrutura |

Isolamento (FR-008): nenhuma rota recebe identificador de conta; todas atuam sobre o `sub` do
token. Não existem rotas por id de recurso neste escopo, então acesso a dados alheios é
impossível por construção.
