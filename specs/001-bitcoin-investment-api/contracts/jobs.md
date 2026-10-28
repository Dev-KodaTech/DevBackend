# Jobs & Queues Contract

**Feature**: [spec.md](../spec.md) | **Research**: [R9, R11](../research.md)

Todas as filas usam BullMQ sobre o Redis da aplicação, consumidas pelo processo `worker`.
Payloads são JSON; valores monetários e de BTC trafegam como **string** decimal (nunca
`number`). Todo payload carrega `requestId` (quando originado de uma requisição) para
correlação de logs.

## Fila `notifications`

Produzida pela API **após o commit** de uma operação bem-sucedida (FR-039, FR-040).
Consumida pelo use case `SendNotificationEmail` via porta `EmailSender`.

Opções: `jobId = "<name>-<operationId>"` (deduplicação; o BullMQ rejeita `:` em ids customizados), `attempts: 8`,
`backoff: { type: "exponential", delay: 30000 }`, `removeOnComplete: 1000`,
`removeOnFail: false` (falhas finais ficam retidas para inspeção e são logadas em `error`).

| Job name | Payload | Assunto do e-mail | Conteúdo mínimo |
|----------|---------|-------------------|-----------------|
| `deposit-confirmation` | `{ operationId, accountId, email, name, amount, occurredAt, requestId }` | "Depósito confirmado" | valor depositado (FR-011) |
| `purchase-confirmation` | `{ operationId, accountId, email, name, amountInvested, btcAmount, price, occurredAt, requestId }` | "Compra de bitcoin realizada" | valor investido em R$ e BTC comprado (FR-023) |
| `redemption-confirmation` | `{ operationId, accountId, email, name, amountRedeemed, btcSold, occurredAt, requestId }` | "Resgate realizado" | BTC vendido e valor resgatado em R$ (FR-032) |

Exemplo:
```json
{ "operationId": "0192f0c7-...", "accountId": "0192f0c4-...", "email": "ana@example.com",
  "name": "Ana Souza", "amountRedeemed": "200.00", "btcSold": "0.00040000",
  "occurredAt": "2026-10-27T13:15:00.000Z", "requestId": "6f1c..." }
```

Os e-mails são texto + HTML simples, em português, com valores formatados em `pt-BR`
(`R$ 200,00`, `0,00040000 BTC`). Templates em
`src/modules/notifications/application/templates/`.

## Fila `quotes` (jobs agendados)

Registrados no boot do worker com `upsertJobScheduler` (idempotente entre réplicas).

| Scheduler id | Padrão (cron) | TZ | Job | Comportamento |
|--------------|---------------|----|-----|---------------|
| `quote-snapshot` | `*/10 * * * *` | UTC | `record-quote-snapshot` | Calcula `slotAt = floor(now, 10min)`; busca cotação na fonte; insere em `quote_snapshots` com `ON CONFLICT (slot_at) DO NOTHING`; atualiza `quote:current`; invalida `quote:history:24h`. Falha da fonte: até 3 tentativas com 20 s de intervalo dentro do mesmo slot; depois o slot fica vazio (omitido no histórico). |
| `quote-purge` | `15 3 * * *` | America/Sao_Paulo | `purge-old-quotes` | `DELETE` de snapshots com `slot_at < now − 90 dias`; loga a quantidade removida. `attempts: 5`, `backoff: { type: "exponential", delay: 60000 }`; falha final logada em `error`. |

## Heartbeat do worker

O worker grava o timestamp atual em `/tmp/worker-heartbeat` a cada 15 s; o healthcheck do
container (`node dist/main/worker-healthcheck.js`) falha se o arquivo tiver mais de 60 s.
