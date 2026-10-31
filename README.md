# API de investimento de bitcoins

API REST em que o cliente deposita reais, compra e resgata bitcoin pela cotação do Mercado
Bitcoin, consulta saldo, posição, extrato, volume diário e histórico de cotação, e recebe um
e-mail de confirmação a cada depósito, compra e resgate.

- **API** (Fastify 5 + Zod): autenticação JWT, rate limit por IP em Redis, erros em
  `application/problem+json` (RFC 9457) e OpenAPI 3.1 gerado dos schemas.
- **Worker** (BullMQ): envia os e-mails (SMTP/mailpit ou Brevo) com novas tentativas, grava um
  snapshot da cotação a cada 10 min e expurga snapshots com mais de 90 dias.
- **Persistência**: PostgreSQL 17 (Prisma 7) para contas, investimentos e extrato; Redis 7 para
  cache de cotação, rate limit e filas.

O código segue uma arquitetura modular em camadas (`domain → application → infrastructure /
interface`), com casos de uso que devolvem `Result<T, E>` em vez de lançar exceções. Os detalhes
de design estão em [`specs/001-bitcoin-investment-api/`](specs/001-bitcoin-investment-api/).

## Constituição (`constitution/`)

Essa constituição é a camada de governança do projeto: o conjunto de princípios inegociáveis
que toda spec, todo plan, toda lista de tarefas e toda linha de implementação precisam
respeitar. Governança, aqui, é o nível das regras que estão acima das decisões do dia a dia e
que decidem o que é aceitável em todas elas.

A pasta [`constitution/`](constitution/) guarda as versões da constituição:

| Arquivo                                                 | Versão | Escopo                                                          |
| ------------------------------------------------------- | ------ | --------------------------------------------------------------- |
| [`constitution-v1.md`](constitution/constitution-v1.md) | 1.0.0  | API (feature 001)                                               |
| [`constitution-v2.md`](constitution/constitution-v2.md) | 1.1.0  | API e cliente web (feature 002), sem alterar as regras da 1.0.0 |

Os seis princípios centrais são: **I. Arquitetura em Camadas**, **II. Lógica de Negócio
Isolada**, **III. Erro como Valor**, **IV. Desenvolvimento Guiado por Testes**,
**V. Simplicidade** e **VI. Agnosticismo Tecnológico**. Cada versão traz ainda as seções
_Engineering Standards_, _Workflow_ e _Governance_ (como a constituição é emendada e
versionada).

## Pré-requisitos

- Docker Engine 24+ com os plugins Docker Compose v2 (`docker compose`, não o antigo
  `docker-compose`) e Buildx
- `git`, `curl`, `jq` e `openssl` (usados nos comandos abaixo)
- Para desenvolvimento e testes fora do container: Node.js 24 LTS e pnpm 10
- Saída HTTPS para `www.mercadobitcoin.net` (cotação real)

No Linux, siga o [passo a passo](#executando-no-linux-passo-a-passo) abaixo.

## Executando no Linux (passo a passo)

Testado em distribuições com `apt` (Ubuntu 22.04+/Debian 12+); em Fedora/RHEL troque `apt` por
`dnf`.

1. Instale o Docker Engine pelo repositório oficial, seguindo o
   [guia da sua distribuição](https://docs.docker.com/engine/install/). Os pacotes do Ubuntu
   (`docker.io`, `docker-compose`) costumam não trazer o Compose v2 nem o Buildx, que o build
   da imagem exige. Pelo repositório da Docker:

   ```bash
   sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
   ```

2. Inicie o serviço e permita usar o Docker sem `sudo`. Depois do `usermod`, saia e entre de
   novo na sessão (ou rode `newgrp docker`):

   ```bash
   sudo systemctl enable --now docker
   sudo usermod -aG docker "$USER"
   docker version && docker compose version && docker buildx version
   ```

3. Instale as ferramentas auxiliares:

   ```bash
   sudo apt install -y git curl jq openssl
   ```

4. Clone o repositório e crie o `.env` com um `JWT_SECRET` aleatório:

   ```bash
   git clone <url-do-repositório> bitcoins && cd bitcoins
   cp .env.example .env
   sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48)|" .env
   ```

   Os demais valores já funcionam com o mailpit local; veja [Configuração](#configuração)
   para usar Brevo ou liberar CORS.

5. Suba o ambiente e confira:

   ```bash
   docker compose up -d --build --wait
   docker compose ps                  # migrate: exited (0); os demais: healthy
   curl -s localhost:3000/health      # {"status":"ok"}
   ```

   API em <http://localhost:3000>, Swagger em <http://localhost:3000/docs> e e-mails em
   <http://localhost:8025>. Rode o [exemplo rápido](#endpoints) para criar uma conta e operar.

6. Para desligar: `docker compose down` (com `-v` apaga também os dados).

Se as portas `3000` ou `8025` já estiverem em uso, `docker compose up` falha com
`address already in use`; libere-as ou troque o lado esquerdo do mapeamento em
[`docker-compose.yml`](docker-compose.yml).

## Configuração

```bash
cp .env.example .env
```

Ajuste ao menos:

| Variável                      | Valor                                                           |
| ----------------------------- | --------------------------------------------------------------- |
| `JWT_SECRET`                  | string aleatória com 32+ caracteres (`openssl rand -base64 48`) |
| `EMAIL_PROVIDER`              | `smtp` (mailpit local) ou `brevo`                               |
| `BREVO_API_KEY`, `EMAIL_FROM` | obrigatórios com `EMAIL_PROVIDER=brevo`                         |
| `CORS_ORIGINS`                | origens permitidas, separadas por vírgula (vazio = bloqueado)   |

Os demais valores de [`.env.example`](.env.example) já apontam para os serviços do
`docker compose` (`postgres`, `redis`, `mailpit`).

`TRUST_PROXY` lista os IPs/CIDRs de proxies confiáveis para o `X-Forwarded-For` (vazio = nenhum;
o rate limit usa o IP do socket). No `docker compose`, o serviço `api` já confia só no IP fixo
do nginx (`web`, `10.203.0.10` na rede `10.203.0.0/24`), e o rate limit conta por IP real do
cliente. Número de hops e `true` são recusados: permitiriam forjar o IP.

## Subindo o ambiente

```bash
docker compose up -d --build
docker compose ps   # migrate: exited (0); api, worker, postgres, redis, mailpit: healthy
```

O serviço `migrate` roda `prisma migrate deploy` e termina antes de `api` e `worker` subirem.

| Serviço                    | URL                                                         |
| -------------------------- | ----------------------------------------------------------- |
| API                        | <http://localhost:3000> (`GET /health` → `{"status":"ok"}`) |
| Swagger UI                 | <http://localhost:3000/docs> (OpenAPI em `/docs/json`)      |
| Mailpit (e-mails enviados) | <http://localhost:8025>                                     |

Para desligar: `docker compose down` (acrescente `-v` para apagar os volumes do banco e do Redis).

## Endpoints

Todas as rotas, exceto cadastro, login, `/health` e `/docs`, exigem
`Authorization: Bearer <accessToken>`. Nenhuma rota recebe id de conta: tudo atua sobre a conta
do token.

| Método e rota               | Descrição                                                     | Sucesso | Erros específicos          |
| --------------------------- | ------------------------------------------------------------- | ------- | -------------------------- |
| `POST /v1/accounts`         | cadastro (`name`, `email`, `password`)                        | `201`   | `400`, `409`               |
| `POST /v1/auth/login`       | login, devolve o `accessToken`                                | `200`   | `400`, `401`               |
| `POST /v1/deposits`         | depósito em reais (`amount`)                                  | `201`   | `400`, `401`               |
| `GET /v1/balance`           | saldo em reais                                                | `200`   | `401`                      |
| `GET /v1/quotes/current`    | cotação atual de compra e venda                               | `200`   | `401`, `503`               |
| `GET /v1/quotes/history`    | cotações das últimas 24 h (até 144 pontos de 10 min)          | `200`   | `401`                      |
| `POST /v1/purchases`        | compra de BTC (`amount` em reais)                             | `201`   | `400`, `401`, `422`, `503` |
| `POST /v1/redemptions`      | resgate de BTC (`amount` em reais), FIFO                      | `201`   | `400`, `401`, `422`, `503` |
| `GET /v1/investments`       | posição: investimentos ativos e variação                      | `200`   | `401`, `503`               |
| `GET /v1/volume/daily`      | BTC comprado e vendido hoje (todas as contas)                 | `200`   | `401`                      |
| `GET /v1/statement?from&to` | extrato (padrão: últimos 90 dias)                             | `200`   | `400`, `401`               |
| `GET /health`               | saúde (PostgreSQL e Redis), sem autenticação e sem rate limit | `200`   | `503`                      |

Toda rota de negócio também pode responder `429 rate-limited` (com `Retry-After`) e
`500 internal-error`. O contrato completo, com exemplos de corpo, está em
[`contracts/http-api.md`](specs/001-bitcoin-investment-api/contracts/http-api.md).

Exemplo rápido:

```bash
API=http://localhost:3000/v1
curl -s -X POST $API/accounts -H 'content-type: application/json' \
  -d '{"name":"Ana","email":"ana@example.com","password":"s3nh4-forte"}'
TOKEN=$(curl -s -X POST $API/auth/login -H 'content-type: application/json' \
  -d '{"email":"ana@example.com","password":"s3nh4-forte"}' | jq -r .accessToken)
curl -s -X POST $API/deposits -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"amount":"1000.00"}'
curl -s -X POST $API/purchases -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' -d '{"amount":"500.00"}'
```

## Precisão financeira

- **Nenhum ponto flutuante** em valores financeiros. Reais são `bigint` de centavos, BTC é
  `bigint` de satoshis (1 BTC = 10^8 sats) e preços são `bigint` de centavos por 1 BTC. No
  banco, todas essas colunas são `BIGINT`.
- **Na API, valores são strings decimais**: reais com 2 casas (`"1500.00"`), BTC com 8 casas
  (`"0.00100000"`), preços com 2 casas. A entrada aceita no máximo 2 casas decimais, maior que
  zero, e **nunca é arredondada**: `"10.005"`, `"0"`, `"-1"`, `"1e3"` e `"01.00"` são recusados
  com `400 invalid-amount`.
- **Compra** usa a cotação de **venda** e arredonda os satoshis **para baixo**
  (`sats = ⌊centavos × 10^8 ÷ preço⌋`); compra que daria menos de 1 satoshi é recusada.
- **Resgate** usa a cotação de **compra** e vende satoshis arredondados **para cima**
  (`⌈centavos × 10^8 ÷ preço⌉`), consumindo os investimentos em ordem FIFO. O saldo recebe
  exatamente o valor pedido. Se um investimento é liquidado só em parte, o restante vira um
  **reinvestimento** com a data e a cotação da compra original. Resgatar exatamente o valor
  disponível liquida tudo, sem resíduo.
- **Valor atual e variação** da posição: `⌊sats × preço ÷ 10^8⌋` e variação truncada em
  centésimos de ponto percentual.
- Cada operação trava a linha da conta (`SELECT … FOR UPDATE`) e grava saldo, investimentos e
  extrato na mesma transação; `CHECK (balance_cents >= 0)` no banco impede saldo negativo.
  Operações recusadas não deixam nenhum efeito e não enviam e-mail.

As fórmulas completas estão em
[`data-model.md › Regras financeiras`](specs/001-bitcoin-investment-api/data-model.md#regras-financeiras).

## Desenvolvimento, qualidade e testes

```bash
pnpm install
pnpm prisma:generate     # gera o Prisma Client em src/generated
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test:unit           # sem Docker
pnpm test:integration    # sobe PostgreSQL e Redis com Testcontainers (Docker em execução)
pnpm test                # tudo
```

No Linux, instale Node.js 24 com [nvm](https://github.com/nvm-sh/nvm) (`nvm install 24`) e
ative o pnpm com `corepack enable && corepack prepare pnpm@10 --activate`. O Testcontainers
usa o socket do Docker, então o usuário precisa estar no grupo `docker` (passo 2 acima); com
Docker rootless, exporte `DOCKER_HOST=unix://$XDG_RUNTIME_DIR/docker.sock` antes dos testes.

### API e worker fora do container

[`docker-compose.dev.yml`](docker-compose.dev.yml) publica PostgreSQL (`5432`), Redis (`6379`)
e o SMTP do mailpit (`1025`) em `127.0.0.1`. A aplicação não lê o `.env` sozinha: as variáveis
precisam estar no ambiente do processo. Por isso use um `.env.local` com os endereços do host:

```bash
DEV='-f docker-compose.yml -f docker-compose.dev.yml'
docker compose $DEV up -d --wait postgres redis mailpit
docker compose $DEV up migrate     # aplica as migrations e termina

sed -e 's|@postgres:|@localhost:|' -e 's|//redis:|//localhost:|' \
  -e 's|^SMTP_HOST=.*|SMTP_HOST=localhost|' .env > .env.local

pnpm install && pnpm prisma:generate
(set -a; . ./.env.local; set +a; pnpm dev:api)      # em um terminal
(set -a; . ./.env.local; set +a; pnpm dev:worker)   # em outro
```

Se a stack completa estiver rodando, pare antes os containers `api` e `worker`
(`docker compose stop api worker`), que ocupam a porta `3000` e consomem as mesmas filas.

A suíte de integração cobre os cenários de aceitação da spec, o contrato OpenAPI, isolamento
entre contas, operações recusadas sem efeito, invariantes financeiros com `fast-check`
(`saldo = Σ depósitos − Σ compras + Σ resgates` e `sats ativos = comprados − vendidos`),
concorrência, rate limit e jobs agendados.

## Cliente web (`web/`)

SPA do cliente final (feature 002) em [`web/`](web/README.md). No `docker compose up -d --build
--wait`, o serviço `web` (nginx não-root) serve o cliente em **http://localhost:8080** e faz
proxy de `/v1` para a API, que não publica porta própria nesse modo. Desenvolvimento, testes
por nível e validação completa: [`specs/002-frontend-web/quickstart.md`](specs/002-frontend-web/quickstart.md).

Antes de usar o compose com o cliente web em produção ou rodar o smoke, confira o pré-requisito
do `trustProxy` na API (quickstart §4): sem ele, o rate limit por IP é compartilhado por todos
os clientes que passam pelo nginx.

## Teste de carga (SC-006)

[`scripts/load-test.ts`](scripts/load-test.ts) cria uma conta, autentica e dispara, em paralelo,
50 req/s por 60 s em `GET /v1/balance`, `GET /v1/quotes/current` e `POST /v1/deposits`.
Imprime p50/p95 por rota e termina com código ≠ 0 se algum p95 passar de 300 ms (meta interna)
ou de 2 s (SC-006), ou se houver respostas fora de 2xx. Como toda a carga sai do mesmo IP, o
rate limit global precisa ser elevado:

```bash
RATE_LIMIT_GLOBAL_PER_MINUTE=100000 docker compose up -d --wait api
pnpm load-test           # BASE_URL, RATE e DURATION_SECONDS são opcionais
docker compose up -d --wait api   # volta ao limite do .env
```

Resultado de referência (28/10/2026; `docker compose` com 1 réplica da API em Docker Desktop
no macOS; 150 req/s no total, todos os depósitos na mesma conta, ou seja, disputando o mesmo
lock de linha):

| Rota                     | p50     | p95      | Requisições       | Respostas    |
| ------------------------ | ------- | -------- | ----------------- | ------------ |
| `GET /v1/balance`        | 35,9 ms | 70,8 ms  | 3000 (50,0 req/s) | 3000 × `200` |
| `GET /v1/quotes/current` | 28,9 ms | 53,3 ms  | 3000 (50,0 req/s) | 3000 × `200` |
| `POST /v1/deposits`      | 46,7 ms | 205,8 ms | 3000 (50,0 req/s) | 3000 × `201` |

Todos os p95 ficaram abaixo da meta interna de 300 ms e muito abaixo dos 2 s de SC-006, sem
erros nem respostas fora de 2xx.
