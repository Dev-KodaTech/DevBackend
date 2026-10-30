# Data Model: Frontend Web do Cliente (feature 002)

**Feature**: [spec.md](./spec.md) | **Plan**: [plan.md](./plan.md) | **Research**: [research.md](./research.md)

Este modelo descreve **entidades de apresentação** do cliente web. As entidades de negócio
(Conta, Investimento, Movimentação, Cotação) pertencem à feature 001 e chegam ao cliente
apenas pelas respostas da API ([http-api.md](../001-bitcoin-investment-api/contracts/http-api.md)).
O cliente não decide regras de negócio; ele deriva, formata e exibe (Princípio II).

## Tipos base (`src/domain/`)

| Tipo | Representação | Origem | Observações |
|------|---------------|--------|-------------|
| `Money` | `{ cents: bigint }` | string da API `^\d+\.\d{2}$` → `BigInt(int + frac)` | `toDecimalString()` → `"1234.56"` (enviado à API); `formatMoney()` → `R$ 1.234,56`; `add`, `subtract`, `compare`; nunca `number` |
| `BitcoinAmount` | `{ satoshis: bigint }` | string da API `^\d+\.\d{8}$` | `formatBtc()` → `0,00100000 BTC`; `add` |
| `BasisPoints` | `bigint` (1 bp = 0,01 %) | derivado | `formatBasisPoints()` → `+1,23%`, `−1,24%`, `0,00%` (sinal explícito; zero sem sinal) |
| `Instant` | `Date` (UTC) | ISO 8601 da API | exibição via `formatDateTime()` (`dd/mm/aaaa HH:mm`) e `formatDate()` (`dd/mm/aaaa`) sempre em `America/Sao_Paulo` |
| `CivilDate` | `string` `YYYY-MM-DD` | filtro do extrato / `date` do volume | enviado à API sem conversão; exibido como `dd/mm/aaaa` |
| `Result<T, E>` | `{ isOk: true, value } \| { isOk: false, error }` | — | mesmo contrato do backend |

Operações inteiras (`integer-math.ts`):

- `divideFloor(a, b)`: divisão arredondada para −∞ (a divisão nativa de `bigint` trunca em
  direção a zero; para `a < 0` com resto ≠ 0 subtrai 1).
- `divideCeil(a, b)`: arredondada para +∞ (para operandos positivos: `(a + b − 1n) / b`).
- `divideTrunc(a, b)`: divisão nativa (usada apenas quando ambos são ≥ 0, equivalente a floor).

---

## 1. Sessão do cliente (`Session`)

**Onde vive**: store Zustand `session` (`src/interface/session/session-store.ts`), persistido
em `sessionStorage` pela porta `SessionStorage`.

| Campo | Tipo | Regra |
|-------|------|-------|
| `token` | `string` | JWT devolvido por `POST /v1/auth/login` (`accessToken`). Nunca em URL, log ou mensagem. |
| `expiresAt` | `number` (epoch ms) | `loginAt + expiresIn × 1000 − 5000` (margem de 5 s). Calculado por `computeExpiresAt()` em `domain/session-expiry.ts`. |

**Estados**:

```text
anonymous ──login ok──▶ authenticated ──timer/401/logout/broadcast──▶ anonymous
     ▲                        │
     └── F5 com sessionStorage válido (expiresAt > now) ──┘  (rehidratação)
```

**Derivações** (`domain/session-expiry.ts`, puras): `computeExpiresAt(loginAt, expiresInSeconds)`,
`remainingMs(expiresAt, now)`, `isExpired(expiresAt, now)`.

**Pontos de checagem da expiração** (todos chamam `isExpired`): (1) timer no instante exato;
(2) `visibilitychange` → visível e `focus` da janela; (3) `pageshow` com `persisted`;
(4) **antes de cada requisição** autenticada (`ensureActive()` na ponte Result ↔ Query, que
devolve `Unauthenticated` sem rede se expirada). Qualquer um deles dispara a transição
`authenticated → anonymous` com `reason`.

**Mutation financeira pendente na expiração** (US1 cenário 11): se, no instante da expiração
(por timer, checagem ou 401), o `mutationCache` tiver uma mutation de depósito, compra ou venda
com `status === 'pending'`, essa mutation é tratada como **`OutcomeUnknown`** — o cliente não
sabe se a API a processou — e nunca é reenviada. O `reason` passa a ser
`expired-during-operation`; após o novo login, a tela de origem abre com
`notice=verify-operation` e exibe a orientação de conferir saldo e extrato.

**Motivo de encerramento** (não persistido; vai como search param `reason` para `/login`):
`expired` | `expired-during-operation` | `account-created` | ausente (logout manual).

**Destino pós-login** (`redirect`): apenas `pathname` de rota protegida (validado; ver
[routes.md](./contracts/routes.md)). Não há preservação de valores digitados (FR-011).

**Invariantes**: ao sair/expirar, `token` e `expiresAt` são removidos, `queryClient.clear()`
esvazia todo dado da API e nenhuma outra cópia existe (Zustand não guarda dados da API).

---

## 2. Cotação exibida (`DisplayedQuote`)

**Fonte**: query `['quote', 'current']` → `GET /v1/quotes/current` → `Quote { buyPrice: Money,
sellPrice: Money, quotedAt: Instant }`.

**Máquina de estados** (derivada do estado do TanStack Query no hook `useCurrentQuote`):

| Estado | Condição no Query | Prévia/confirmação | Exibição |
|--------|-------------------|--------------------|----------|
| `loading` | `isPending && !data` | indisponível | esqueleto "carregando cotação" |
| `current` | `data && !isError` | **disponível** | compra/venda + "às HH:mm" + botão atualizar |
| `stale` | `data && isError` (último refetch falhou) | indisponível | valores anteriores + badge "desatualizada (HH:mm)" + motivo + tentar de novo |
| `unavailable` | `!data && isError` | indisponível | aviso "cotação indisponível" + tentar de novo |

```text
loading ──ok──▶ current ──refetch falha──▶ stale ──refetch ok──▶ current
   │                                          │
   └──falha──▶ unavailable ──refetch ok──▶ current   (stale/unavailable nunca viram "current" sem nova resposta)
```

Transições automáticas: intervalo de 60 s (aba visível), foco da janela, botão "atualizar
agora". Cada chegada em `current` dispara `invalidateQueries(['positions'])`.

Campos exibidos: `buyPrice`, `sellPrice`, `quotedAt` (formatado `HH:mm`, com data completa em
`title`/texto visualmente oculto quando não é hoje), `status`, `error?: ApiError`.

---

## 3. Resumo da carteira (`WalletSummary`)

**Fontes**: `['balance']` → `{ balance: Money }`; `['positions']` → `Position` (ver §7).
As duas falham e se recuperam de forma independente (FR-018); o resumo é derivado só quando a
posição está disponível.

**Derivação** (`domain/wallet-summary.ts`, pura, entrada = lista de investimentos da API):

| Campo | Fórmula | Arredondamento |
|-------|---------|----------------|
| `totalInvested` | Σ `amountInvested` | exato (soma de centavos) |
| `currentGrossValue` | Σ `currentGrossValue` | exato |
| `result` | `currentGrossValue − totalInvested` | exato (pode ser negativo) |
| `variationBp` | `divideFloor((currentGrossValue − totalInvested) × 10 000, totalInvested)` | **para −∞** em 2 casas: +1,239 % → +1,23 %; −1,239 % → −1,24 % |
| `direction` | `result > 0` → `up`; `< 0` → `down`; `= 0` → `flat` | texto "alta" / "queda" / "estável" além da cor (FR-029) |

**Cotação `stale`** (FR-018): o resumo segue derivado da última `Position` em cache, com
`position.quote.quotedAt` como horário e a badge "desatualizada"; só `unavailable` sem posição
em cache mostra o aviso. O mesmo vale para `PositionTotals` (§7) e `availableForRedemption` (§4).

Casos: lista vazia → `WalletSummary` ausente (tela mostra convite para comprar, FR-017);
`totalInvested = 0` com lista não vazia é impossível pelo contrato (compra ≥ 1 satoshi e
≥ R$ 0,01) e é tratado como `variationBp` indefinido por segurança.

Exemplos de teste (SC-011): (1000,00 → 1012,34) = +123 bp, result +12,34;
(1000,00 → 987,61) = −124 bp, result −12,39; (500,00 → 550,00) = +1000 bp.

---

## 4. Prévia de operação (`OperationPreview`)

**Fontes**: valor digitado (parser pt-BR) + `DisplayedQuote` em estado `current`.

| Campo | Compra | Venda |
|-------|--------|-------|
| `amount` | `Money` do campo | `Money` do campo |
| `quotePrice` | `sellPrice` (cotação de venda) | `buyPrice` (cotação de compra) |
| `quotedAt` | `quotedAt` da cotação usada | idem |
| `estimatedBtc` | `BitcoinAmount(divideTrunc(amount.cents × 10^8, sellPrice.cents))` — **truncado** | `BitcoinAmount(divideCeil(amount.cents × 10^8, buyPrice.cents))` — **para cima** |
| `binding` | `false` (sempre; rotulada "estimativa, não vinculante") | `false` |

Exemplos (SC-011): compra R$ 100,00 a R$ 350.000,00 → 0,00028571 BTC; venda R$ 100,00 a
R$ 350.000,00 → 0,00028572 BTC; compra R$ 500,00 a R$ 520.000,00 → 0,00096153 BTC.

**Ciclo de vida**: criada ao submeter o formulário com valor válido e cotação `current`;
recalculada (`useMemo`) a cada mudança da cotação enquanto o diálogo está aberto (FR-048);
fechada ao confirmar, cancelar, quando a cotação deixa de ser `current` (FR-050) ou na
expiração da sessão (FR-008). Compra com estimativa `0 satoshi` continua permitida (a recusa é
da API; a interface mostra a mensagem "pequeno demais" ao receber `InvalidAmount`).

**Valor disponível para resgate** (`availableForRedemption`): Σ `currentGrossValue` da
posição; recalculado a cada reconsulta da posição (que acompanha a cotação). Com a cotação
`stale`, permanece visível com `position.quote.quotedAt` e a marca "desatualizado" (FR-034).

---

## 5. Resultado de operação (`OperationResult`)

Dados **oficiais** devolvidos pela API, exibidos sem alteração (FR-026, FR-038, FR-021). Nunca
substituídos por valores locais.

| Operação | Campos (decodificados dos schemas de resposta) | Efeito no cliente |
|----------|-----------------------------------------------|-------------------|
| `DepositResult` | `id`, `amount: Money`, `balance: Money`, `occurredAt: Instant` | `setQueryData(['balance'], balance)`; invalida `['statement']` |
| `PurchaseResult` | `investmentId`, `amountInvested: Money`, `btcAmount: BitcoinAmount`, `price: Money`, `purchasedAt: Instant`, `balance: Money` | `setQueryData(['balance'])`; invalida `['positions']`, `['statement']`, `['volume']` |
| `RedemptionResult` | `redemptionId`, `amountRedeemed: Money`, `btcSold: BitcoinAmount`, `price: Money`, `occurredAt: Instant`, `balance: Money`, `closedInvestmentIds: string[]`, `reinvestment: Reinvestment \| null` | idem |
| `Reinvestment` | `investmentId`, `btcAmount`, `amountInvested`, `price`, `purchasedAt` | seção exibida só quando ≠ `null` |

**Estado da operação no hook** (`useFinancialMutation`):

```text
idle ──confirmar──▶ pending (botão bloqueado, trava anti-duplo-envio)
pending ──201──▶ success(result)      → tela de resultado + aviso de e-mail
pending ──ApiError 4xx/5xx──▶ refused(error) → mensagem específica, dados inalterados (FR-053)
pending ──OutcomeUnknown──▶ unknown   → "não foi possível confirmar; confira saldo e extrato" (FR-052), sem reenvio
pending ──expiração da sessão (timer, checagem ou 401)──▶ unknown (OutcomeUnknown) + fluxo de expiração com reason=expired-during-operation; orientação exibida na tela de origem após o novo login (notice=verify-operation)
```

---

## 6. Movimentação exibida (`StatementEntryView`)

**Fonte**: `['statement', { from?, to? }]` → `GET /v1/statement` → `{ from: CivilDate, to:
CivilDate, entries: StatementEntry[] }` com `StatementEntry { id, type, amount: Money,
btcAmount: BitcoinAmount | null, price: Money | null, occurredAt: Instant }`.

| Campo exibido | Derivação |
|---------------|-----------|
| `typeLabel` | `DEPOSIT` → "Depósito"; `PURCHASE` → "Compra"; `REDEMPTION` → "Resgate"; `REINVESTMENT` → "Reinvestimento" |
| `occurredAtLabel` | `formatDateTime(occurredAt)` em America/Sao_Paulo |
| `amountLabel` | `formatMoney(amount)` |
| `btcLabel` | `formatBtc(btcAmount)` ou "—" com texto oculto "não se aplica" |
| `priceLabel` | `formatMoney(price)` ou "—" |

**Ordenação** (`domain/statement-order.ts`): a API devolve `occurredAt ASC, id ASC`; o cliente
exibe o inverso (`toReversed()`), preservando o desempate. **Últimas 5** do Dashboard =
`sortNewestFirst(entries).slice(0, 5)` sobre a query sem filtro.

**Período exibido**: `from`/`to` devolvidos pela API (não os digitados), em `dd/mm/aaaa`.

**Apresentação**: tabela a partir de 768 px; abaixo disso, cartões empilhados (um por
movimentação: tipo e data/hora no topo, valor, BTC e cotação com rótulos), sem rolagem
horizontal (SC-006).

**Filtro** (`StatementFilter`): `{ from?: CivilDate, to?: CivilDate }` nos search params da
rota; a interface valida apenas o formato (data civil existente); o intervalo é decisão da API
(`InvalidDateRange` aparece junto ao filtro mantendo a lista anterior — a query anterior
permanece no cache com `placeholderData: keepPreviousData`).

---

## 7. Posição (`Position`) e investimento exibido

**Fonte**: `['positions']` → `GET /v1/investments` → `{ investments: Investment[], quote: {
buyPrice: Money, quotedAt: Instant } }` com `Investment { id, purchasedAt: Instant,
amountInvested: Money, btcAmount: BitcoinAmount, purchasePrice: Money,
priceVariationPercent: string, currentGrossValue: Money }`.

- `priceVariationPercent` é mantido como **string da API** (`"-1.00"`) e formatado para
  `−1,00%` sem reconversão numérica; `direction` deriva do sinal da string (`-` → queda; `0.00`
  → estável; demais → alta).
- Ordem: a da API (FIFO, mais antigo primeiro), sem reordenar (FR-028).
- Apresentação: tabela a partir de 768 px; abaixo disso, cartões empilhados (um por
  investimento, com rótulo visível por campo), sem rolagem horizontal (SC-006).
- Rodapé (`PositionTotals`): `totalInvested`, `currentGrossValue`, `result` — mesmas somas
  exatas do §3, sem variação percentual.
- `quote.quotedAt` da resposta é o horário exibido junto da posição (FR-033).

---

## 8. Ponto do gráfico (`ChartPoint`) e grade de slots

**Fonte**: `['quote', 'history']` → `GET /v1/quotes/history` → `{ points: HistoryPoint[] }` com
`HistoryPoint { slotAt: Instant, buyPrice: Money, sellPrice: Money }`, ascendente, ≤ 144.

**Grade** (`domain/quote-history-grid.ts`, pura): a partir do primeiro e do último `slotAt`,
gera todos os slots de 10 min do intervalo; slots sem ponto → `null` (lacuna). Não usa o
relógio do cliente, não interpola e não cria pontos fora do intervalo devolvido.

```text
ChartSlot = { slotAt: Instant, point: HistoryPoint | null }
ChartPoint (para Recharts) = { t: number (epoch ms), buy: number | null, sell: number | null, source: HistoryPoint | null }
```

- `buy`/`sell` = `Number(cents) / 100` **só para posicionar**; tooltip e tabela usam `source`
  (`Money`) → formatação exata.
- Tabela acessível: uma linha por `HistoryPoint` (horário `HH:mm` de dd/mm, compra, venda) e
  uma linha "Sem registro entre HH:mm e HH:mm" entre vizinhos com `Δ > 10 min`.
- Lista vazia → estado "sem registros nas últimas 24 horas" (sem gráfico).
- Um único ponto → gráfico com um ponto e tabela de uma linha.

---

## 9. Volume do dia (`DailyVolume`)

**Fonte**: `['volume', 'daily']` → `GET /v1/volume/daily` → `{ date: CivilDate, btcBought:
BitcoinAmount, btcSold: BitcoinAmount }`. Exibido como `0,00300000 BTC comprados` /
`0,00050000 BTC vendidos` em `dd/mm/aaaa`. Zero → `0,00000000 BTC`.

---

## 10. Entrada de valor em reais (`AmountInput`)

**Parser** (`domain/amount-input.ts`): `parseAmountPtBr(text): Result<Money, AmountInputError>`.

| Entrada | Resultado |
|---------|-----------|
| `"1.234,56"`, `"1234,56"`, `"1234"`, `"0,5"`, `"1.000.000,00"` | ok (centavos exatos) |
| `""`, `"   "` | `Empty` |
| `"10,005"`, `"1,234"` (3 casas) | `TooManyDecimals` (sem arredondar) |
| `"0"`, `"0,00"` | `Zero` |
| `"-5"`, `"abc"`, `"1234.56"`, `"1.23"`, `"1,2,3"` | `InvalidFormat` |
| 16+ dígitos inteiros | `TooLarge` |

Gramática aceita: `^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$`, com até 15 dígitos inteiros após
remover os pontos. Formatação de retorno (`formatAmountInput(Money)`) → `1.234,56`
(round-trip garantido por teste de propriedade).

---

## 11. Erro de API (`ApiError`) — união discriminada

Definido em `src/application/api-error.ts`; tabela completa com mapeamento e mensagens em
[contracts/api-client.md](./contracts/api-client.md).

```text
ValidationFailed { fields: { field, message }[] } | InvalidAmount | InvalidDateRange
| InvalidCredentials | Unauthenticated | NotFound | EmailAlreadyRegistered
| InsufficientBalance | RedemptionExceedsAvailable
| RateLimited { retryAfterSeconds } | QuoteUnavailable { retryAfterSeconds }
| InternalError | NetworkError | Timeout | OutcomeUnknown | ContractViolation { reason }
```

---

## Relações

```text
Session ──governa──▶ todas as queries (sem sessão: nenhuma query roda; clear() ao sair)
DisplayedQuote ──current──▶ OperationPreview (compra/venda) ; ──sucesso──▶ invalida Position
Position ──Σ──▶ WalletSummary (Dashboard) ; ──Σ──▶ availableForRedemption (Venda) ; ──▶ PositionTotals
Balance ◀──setQueryData── OperationResult (depósito, compra, venda)
Statement ──reverse──▶ StatementEntryView[] ; ──slice(0,5)──▶ últimas movimentações
HistoryPoint[] ──grade──▶ ChartSlot[] ──▶ ChartPoint[] (gráfico) e linhas da tabela
```
