# Data Model: API de Investimento em Bitcoins

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Date**: 2026-10-27

Convenções:
- Valores em reais: `BIGINT` em **centavos** (`*_cents`); no domínio, `Money`.
- Quantidades de BTC: `BIGINT` em **satoshis** (`*_sats`, 1 BTC = 10^8 sats); no domínio,
  `BitcoinAmount`.
- Preços de BTC: `BIGINT` em **centavos por 1 BTC** (`*_price_cents`).
- Timestamps: `timestamptz` em UTC. IDs: UUID v7 gerados pela aplicação.
- Tabelas em `snake_case` (via `@@map`/`@map` no Prisma); modelos em `PascalCase`.

---

## Value objects (domínio)

| Value object | Representação | Invariantes | Operações |
|--------------|---------------|-------------|-----------|
| `Money` | `cents: bigint` | `cents ≥ 0` | `fromDecimalString`, `fromCents`, `add`, `subtract` (→ `Result`, nunca negativo), `isGreaterThan`, `toDecimalString` (2 casas) |
| `BitcoinAmount` | `sats: bigint` | `sats ≥ 0` | `fromSats`, `add`, `subtract`, `min`, `isZero`, `toDecimalString` (8 casas) |
| `BtcPrice` | `centsPerBtc: bigint` | `> 0` | usado nas conversões abaixo |
| `Quote` | `buyPrice`, `sellPrice: BtcPrice`, `quotedAt`, `fetchedAt` | `buyPrice ≤ sellPrice` | `isFresh(now, 60s)` |
| `DateRange` | `startDate`, `endDate` (datas civis) | `start ≤ end`, `≤ 366 dias` | `resolveStatementRange(from?, to?, today)` |
| `Result<T, E>` | `{ isOk: true, value } \| { isOk: false, error }` | — | `ok`, `err` |

---

## Entidades e tabelas

### Account (`accounts`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | UUID | PK |
| `name` | TEXT | 1–120 caracteres, `trim` |
| `email` | TEXT | lowercase + `trim`; **UNIQUE** (FR-002) |
| `password_hash` | TEXT | argon2id; nunca retornado nem logado (FR-004) |
| `balance_cents` | BIGINT | default `0`; `CHECK (balance_cents >= 0)` (FR-013) |
| `created_at`, `updated_at` | timestamptz | |

- `balance_cents` é o saldo corrente, alterado apenas dentro da transação com
  `SELECT ... FOR UPDATE` da linha.
- Invariante (SC-002): `balance = Σ depósitos − Σ compras + Σ resgates` no extrato.

### Investment (`investments`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | UUID | PK |
| `account_id` | UUID | FK → `accounts.id` |
| `fifo_sequence` | BIGINT | da sequence `investment_fifo_seq` na compra; **copiado** no reinvestimento (FR-029) |
| `purchased_at` | timestamptz | instante da compra; **herdado** no reinvestimento (FR-029) |
| `invested_cents` | BIGINT | `> 0` na compra; `≥ 0` no reinvestimento |
| `purchase_price_cents` | BIGINT | cotação de venda usada na compra; herdada no reinvestimento |
| `sats` | BIGINT | `CHECK (sats > 0)` |
| `status` | enum `ACTIVE` \| `CLOSED` | |
| `origin` | enum `PURCHASE` \| `REINVESTMENT` | |
| `source_investment_id` | UUID? | FK → `investments.id`; obrigatório se `origin = REINVESTMENT` |
| `closed_at` | timestamptz? | preenchido ao encerrar |
| `created_at` | timestamptz | instante real de criação da linha |

Índices:
- `(account_id, fifo_sequence) WHERE status = 'ACTIVE'` — **UNIQUE parcial** (SQL na migration).
- `(account_id, status)`.

Transições de estado:

```text
            compra                         resgate total
  (novo) ──────────▶ ACTIVE ─────────────────────────────▶ CLOSED
                       │
                       │ resgate parcial
                       ▼
                     CLOSED  +  novo Investment(origin = REINVESTMENT, ACTIVE,
                                 fifo_sequence, purchased_at e purchase_price herdados)
```

Um investimento `CLOSED` nunca volta a `ACTIVE` e nunca é alterado (exceto `status`/`closed_at`
na transição).

### LedgerEntry (`ledger_entries`) — movimentação do extrato, insert-only

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | UUID | PK |
| `account_id` | UUID | FK → `accounts.id` |
| `operation_id` | UUID | agrupa as entradas de uma mesma operação (resgate + reinvestimento) e serve de base para o `jobId` do e-mail (`<name>-<operationId>`) |
| `type` | enum `DEPOSIT` \| `PURCHASE` \| `REDEMPTION` \| `REINVESTMENT` | |
| `amount_cents` | BIGINT | `> 0` (≥ 0 em `REINVESTMENT`) |
| `sats` | BIGINT? | obrigatório em `PURCHASE`, `REDEMPTION`, `REINVESTMENT`; nulo em `DEPOSIT` |
| `price_cents` | BIGINT? | cotação usada; nulo em `DEPOSIT` |
| `investment_id` | UUID? | `PURCHASE`/`REINVESTMENT`: investimento criado |
| `occurred_at` | timestamptz | instante da operação (`Clock`) |

Índices: `(account_id, occurred_at)` (extrato, FR-034); `(type, occurred_at)` (volume diário).
Sem `UPDATE`/`DELETE` no repositório (a porta só expõe `append` e consultas).

Significado por tipo:

| Tipo | `amount_cents` | `sats` | `price_cents` | Efeito no saldo |
|------|----------------|--------|---------------|-----------------|
| `DEPOSIT` | valor depositado | — | — | `+amount` |
| `PURCHASE` | valor investido | sats comprados | cotação de venda | `−amount` |
| `REDEMPTION` | valor creditado (= solicitado) | total de sats vendidos | cotação de compra | `+amount` |
| `REINVESTMENT` | `invested_cents` do novo investimento | sats residuais | cotação original | nenhum |

### QuoteSnapshot (`quote_snapshots`)

| Campo | Tipo | Regras |
|-------|------|--------|
| `id` | UUID | PK |
| `slot_at` | timestamptz | múltiplo exato de 10 min; **UNIQUE** (idempotência, FR-015) |
| `buy_price_cents` | BIGINT | `> 0` |
| `sell_price_cents` | BIGINT | `> 0`, `≥ buy_price_cents` |
| `quoted_at` | timestamptz | instante informado pela fonte |
| `created_at` | timestamptz | |

Retenção: linhas com `slot_at < now − 90 dias` são apagadas pelo job diário (FR-017).

### Estado em Redis (não persistente)

| Chave | Conteúdo | TTL | Uso |
|-------|----------|-----|-----|
| `quote:current` | `{ buyPriceCents, sellPriceCents, quotedAt, fetchedAt }` (strings) | 120 s | FR-018 |
| `quote:refresh:lock` | token do dono | 3 s | anti-thundering-herd |
| `quote:history:24h` | lista serializada dos pontos | 10 min, invalidada a cada snapshot | FR-016 |
| prefixos do rate limit e do BullMQ | gerenciados pelas libs | — | — |

### Notificação (job, não tabela)

Ver [contracts/jobs.md](./contracts/jobs.md). Não é persistida no PostgreSQL.

---

## Regras financeiras

Notação: `÷↓` divisão inteira com piso, `÷↑` divisão inteira com teto (operandos positivos);
`SATS = 10^8`.

### Entrada de valores (FR-041)

`"100.50"` → `10050n`. Rejeita: `"0"`, `"0.00"`, `"-1"`, `"1e3"`, `"10.005"`, `"1,00"`, `" 1"`,
`"01.00"`, mais de 15 dígitos inteiros. Não há arredondamento da entrada.

### Compra (FR-019 a FR-023)

```text
price   = quote.sellPrice                       # cotação de venda
sats    = (amountCents × SATS) ÷↓ price
sats < 1                → InvalidAmount
amountCents > balance   → InsufficientBalance
balance        -= amountCents
Investment(ACTIVE, PURCHASE, invested = amountCents, purchase_price = price, sats,
           purchased_at = now, fifo_sequence = nextval)
LedgerEntry(PURCHASE, amountCents, sats, price)
```

Exemplo: R$ 500,00 a R$ 500.000,00 → `50000 × 10^8 ÷↓ 50000000 = 100000` sats
(0,00100000 BTC).

### Valor atual e limite de resgate (FR-025, FR-031)

```text
price        = quote.buyPrice                   # cotação de compra
grossValue_i = (sats_i × price) ÷↓ SATS
available    = (Σ sats_i × price) ÷↓ SATS       # sobre o total, não a soma dos pisos
amountCents > available → RedemptionExceedsAvailable
```

### Resgate FIFO com reinvestimento (FR-026 a FR-030)

```text
toSell    = (amountCents × SATS) ÷↑ price       # ≤ Σ sats_i, garantido pelo limite acima
if amountCents = available: toSell = Σ sats_i  # liquida tudo; fração < 1 centavo não é devolvida (FR-026)
remaining = toSell
for inv in active investments ordered by fifo_sequence ASC while remaining > 0:
    taken      = min(inv.sats, remaining)
    remaining -= taken
    close(inv)
    if taken < inv.sats:                        # liquidação parcial
        residual = inv.sats − taken
        Investment(ACTIVE, REINVESTMENT, sats = residual,
                   purchase_price = inv.purchase_price,
                   invested = (residual × inv.purchase_price) ÷↓ SATS,
                   purchased_at = inv.purchased_at, fifo_sequence = inv.fifo_sequence,
                   source = inv.id)
        LedgerEntry(REINVESTMENT, invested, residual, inv.purchase_price)
balance += amountCents                          # crédito exato do valor solicitado
LedgerEntry(REDEMPTION, amountCents, toSell, price)
```

Propriedades testadas (unitário + property-based):
1. `Σ sats vendidos = toSell ≤ Σ sats ativos antes` (nunca vende mais do que possui).
2. `Σ sats ativos depois = Σ sats ativos antes − toSell` (SC-003).
3. No máximo um investimento é parcialmente liquidado por resgate.
4. Saldo aumenta exatamente `amountCents`.
5. Resgate com `amountCents = available` sempre liquida tudo (`toSell = Σ sats`), sem
   reinvestimento (edge case da spec). Ex.: 100001 sats a R$ 500.000,00 → available
   R$ 500,00; o teto daria 100000 sats e deixaria 1 sat residual, por isso a regra explícita.

Exemplo (spec US7, cenário 3): 0,001 BTC a R$ 400.000; compra atual R$ 500.000; resgate
R$ 200,00 → `toSell = 20000 × 10^8 ÷↑ 50000000 = 40000` sats; residual `60000` sats;
`invested = 60000 × 40000000 ÷↓ 10^8 = 24000` (R$ 240,00).

### Posição (FR-024, FR-025)

```text
grossValue   = (sats × buyNow) ÷↓ SATS
variationBp  = trunc((buyNow − purchasePrice) × 10000 / purchasePrice)   # centésimos de %
variation    = format(variationBp, 2 casas, com sinal)
```

Exemplo: compra a R$ 500.000, `buyNow` = R$ 495.000 → `−100` bp → `"-1.00"`.

### Extrato (FR-033 a FR-035)

```text
today = Clock.now() em America/Sao_Paulo
(nenhuma)        → [today − 89 dias, today]       # 90 dias civis inclusivos
(from)           → [from, today]
(to)             → [to − 89 dias, to]
(from, to)       → [from, to]
start > end ou (end − start + 1) > 366 dias → InvalidDateRange
consulta UTC: occurred_at ∈ [início do dia start em SP, início do dia end+1 em SP)
ordem: occurred_at ASC, id ASC
```

### Volume diário (FR-036)

```text
[início de hoje em SP, início de amanhã em SP) em UTC
bought = Σ sats WHERE type = PURCHASE
sold   = Σ sats WHERE type = REDEMPTION       # REINVESTMENT não conta
```

---

## Catálogo de erros (FR-038)

| `kind` | Origem | Ver contrato |
|--------|--------|--------------|
| `ValidationFailed` | formato inválido (Zod) em campos que não são valor nem data (ex.: cadastro, login) ou JSON malformado | 400 |
| `NotFound` | rota inexistente | 404 |
| `EmailAlreadyRegistered` | cadastro | 409 |
| `InvalidCredentials` | login | 401 |
| `Unauthenticated` | token ausente/inválido/expirado/conta inexistente | 401 |
| `InvalidAmount` | campo `amount` malformado (Zod) **ou** compra < 1 satoshi (domínio) | 400 |
| `InsufficientBalance` | compra | 422 |
| `RedemptionExceedsAvailable` | resgate | 422 |
| `InvalidDateRange` | `from`/`to` malformados (Zod) **ou** início > fim / > 366 dias (domínio) | 400 |
| `QuoteUnavailable` | cotação, compra, resgate, posição | 503 |
| `RateLimited` | qualquer rota | 429 |
| `PersistenceFailure` / `Unexpected` | infraestrutura | 500 |

Tabela completa com `type` URIs em [contracts/http-api.md](./contracts/http-api.md#erros).
