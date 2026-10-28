# Quickstart: validação end-to-end

**Feature**: [spec.md](./spec.md) | **Contratos**: [http-api.md](./contracts/http-api.md),
[jobs.md](./contracts/jobs.md)

Guia para provar que a feature funciona em um ambiente Linux. O passo a passo definitivo
para usuários fica no `README.md` (entregue na implementação); aqui estão os cenários de
validação e os resultados esperados.

## Pré-requisitos

- Docker Engine 24+ e Docker Compose v2.
- Opcional (rodar fora do container e executar testes): Node.js 24 LTS e pnpm 10.
- Acesso de saída HTTPS para `www.mercadobitcoin.net` (cotação real).

## 1. Configuração

```bash
cp .env.example .env
# Ajuste ao menos:
#   JWT_SECRET=<string aleatória com 32+ caracteres>   (ex.: openssl rand -base64 48)
#   EMAIL_PROVIDER=smtp                                  (mailpit local)
# Para Brevo: EMAIL_PROVIDER=brevo, BREVO_API_KEY=..., EMAIL_FROM=...
```

## 2. Subir o ambiente

```bash
docker compose up -d --build
docker compose ps        # migrate: exited (0); api, worker, postgres, redis, mailpit: healthy
```

Esperado: o serviço `migrate` executa `prisma migrate deploy` e termina com código 0 antes de
`api` e `worker` iniciarem.

- API: `http://localhost:3000` — `GET /health` → `200 {"status":"ok"}`
- Swagger: `http://localhost:3000/docs`
- Mailpit (e-mails): `http://localhost:8025`

## 3. Fluxo principal (US1 → US8) com curl

```bash
API=http://localhost:3000/v1

curl -s -X POST $API/accounts -H 'content-type: application/json' \
  -d '{"name":"Ana","email":"ana@example.com","password":"s3nh4-forte"}'          # 201

TOKEN=$(curl -s -X POST $API/auth/login -H 'content-type: application/json' \
  -d '{"email":"ana@example.com","password":"s3nh4-forte"}' | jq -r .accessToken)   # 200
AUTH="authorization: Bearer $TOKEN"

curl -s -X POST $API/deposits    -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"1000.00"}'  # 201
curl -s        $API/balance      -H "$AUTH"                                          # {"balance":"1000.00"}
curl -s        $API/quotes/current -H "$AUTH"                                        # buyPrice, sellPrice, quotedAt
curl -s -X POST $API/purchases   -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"500.00"}'   # 201
curl -s        $API/investments  -H "$AUTH"                                          # 1 investimento ativo
curl -s -X POST $API/redemptions -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"100.00"}'   # 201
curl -s        $API/statement    -H "$AUTH"                                          # DEPOSIT, PURCHASE, REDEMPTION, REINVESTMENT
curl -s        $API/volume/daily -H "$AUTH"
curl -s        $API/quotes/history -H "$AUTH"
```

Resultados esperados:

| Passo | Verificação |
|-------|-------------|
| Saldo após compra | `500.00` |
| Resgate de R$ 100 | saldo `600.00`; `reinvestment` não nulo (liquidação parcial); `btcSold` = ⌈100 × 10^8 / buyPrice⌉ satoshis |
| Extrato | 4 entradas em ordem cronológica; `REINVESTMENT` com o mesmo `price` da compra |
| Posição | 1 investimento com `purchasedAt` igual ao da compra original (FR-029) |
| Mailpit | 3 e-mails: depósito, compra, resgate |
| Histórico | pontos com `slotAt` em minutos múltiplos de 10 (aguarde ≥ 1 slot após subir o worker) |

## 4. Cenários negativos

```bash
curl -s -o /dev/null -w '%{http_code}\n' $API/balance                                           # 401
curl -s -X POST $API/purchases -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"999999.00"}'  # 422 insufficient-balance
curl -s -X POST $API/deposits  -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"10.005"}'     # 400 invalid-amount
curl -s -X POST $API/redemptions -H "$AUTH" -H 'content-type: application/json' -d '{"amount":"999999.00"}' # 422 redemption-exceeds-available
curl -s "$API/statement?from=2026-10-27&to=2026-01-01" -H "$AUTH"                               # 400 invalid-date-range
curl -s -X POST $API/auth/login -H 'content-type: application/json' -d '{"email":"nao@existe.com","password":"qualquer1"}'  # 401 invalid-credentials
```

Esperado: corpo `application/problem+json` com `type`, `title`, `status`, `requestId`, sem
stack trace; nenhuma alteração de saldo e nenhum e-mail novo no mailpit.

## 5. Testes automatizados e qualidade

```bash
pnpm install
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test:unit            # sem Docker
pnpm test:integration     # Testcontainers: requer Docker em execução
```

Esperado: todos passam. A suíte de integração cobre os Acceptance Scenarios da spec e os
testes específicos do Plan (mapeamento `ticker.sell`/`ticker.buy`, regra de 60 s,
concorrência, isolamento entre contas, operações recusadas sem efeito e sem e-mail).

## 6. Resiliência (manual)

| Ação | Esperado |
|------|----------|
| `docker compose stop mailpit` e fazer um depósito | `201`; job do e-mail fica em retry; ao religar o mailpit o e-mail chega (FR-039) |
| Bloquear a saída para a fonte de cotação por > 60 s e tentar comprar | `503 quote-unavailable` com `Retry-After`; saldo inalterado |
| `docker compose up -d --scale worker=2` | Snapshots continuam com um registro por slot (sem duplicatas) |
| `docker compose stop worker` | Encerramento gracioso (logs mostram jobs concluídos antes de sair) |

## Registro de validação (2026-10-28)

Executado com `docker compose` em Docker Desktop (macOS), cotação real do Mercado Bitcoin.

| Seção | Resultado |
|-------|-----------|
| 2. Subir o ambiente | `migrate` exited (0); `api`, `worker`, `postgres`, `redis`, `mailpit` healthy; `/health` → `200`, `/docs` → `200` |
| 3. Fluxo principal | Conforme a tabela: saldo `500.00` após a compra e `600.00` após o resgate; `btcSold` = ⌈10000 × 10^8 ÷ 43502600⌉ = `0.00022988`; reinvestimento de `0.00091947` BTC (`399.99`) com `purchasedAt` e `price` da compra original; extrato com 4 entradas; 3 e-mails no mailpit |
| 4. Cenários negativos | `401`, `422 insufficient-balance`, `400 invalid-amount`, `422 redemption-exceeds-available`, `400 invalid-date-range`, `401 invalid-credentials` (corpos idênticos para e-mail inexistente e senha errada, exceto `requestId`); problem+json sem stack; saldo inalterado |
| 6. mailpit parado | depósito `201`; worker registra a falha e refaz; o e-mail chega ~35 s depois de religar o mailpit |
| 6. fonte de cotação fora | `503 quote-unavailable` com `Retry-After: 10` em compra e posição; saldo inalterado |
| 6. `--scale worker=2` | um único `quote_snapshots` por slot (20:30Z) e um único agendador por job no Redis |
| 6. `stop worker` | ambas as réplicas saem com código 0 em ~1 s, com o log "Encerrando o worker" |

Desvios e observações:

- **Histórico vazio logo após subir**: esperado; o primeiro ponto aparece no slot seguinte à
  subida do worker (aqui, 20:30Z).
- **Fonte de cotação bloqueada**: simulada com uma segunda instância da API
  (`docker compose run -p 3001:3000 -e QUOTE_SOURCE_URL=http://fonte-fora-do-ar.invalid/... api`)
  em vez de bloquear a rede, com a última cotação no Redis já com mais de 60 s.
- **Encerramento gracioso**: não havia job em andamento no momento do `stop`, então a drenagem
  em si não foi observada; o worker não loga uma mensagem de conclusão após `worker.close()`.
- **Teste de carga**: exige `RATE_LIMIT_GLOBAL_PER_MINUTE` elevado, porque toda a carga sai de um
  único IP (ver README › Teste de carga).
