# Feature Specification: API de Investimento em Bitcoins

**Feature Branch**: `001-bitcoin-investment-api` (diretório de spec; nenhuma branch foi criada)

**Created**: 2026-10-27

**Status**: Draft

**Input**: User description: "API de investimento em bitcoins. Permite que uma pessoa crie uma conta, deposite reais (sem movimentação financeira real), compre e venda bitcoins com o saldo da conta, acompanhe a posição dos seus investimentos, consulte cotação, histórico e extrato. Toda operação do cliente exige autenticação, exceto cadastro e login." (descrição completa com user stories, regras transversais e fora de escopo fornecida pelo usuário)

## Clarifications

### Session 2026-10-27

- Q: No resgate parcial, o residual preserva a quantidade de BTC não vendida ou é o valor
  residual em reais reconvertido pela cotação original? → A: Preserva a quantidade de BTC não
  vendida, com a cotação original e valor investido proporcional (FR-028).
- Q: O reinvestimento herda a data/posição do investimento original ou passa a ser o mais
  recente da fila? → A: Herda a data de compra original e mantém a posição na ordem de
  liquidação (FR-029).
- Q: No resgate, vender BTC arredondado para cima e creditar o valor exato, ou truncar e
  creditar menos? → A: A quantidade total a vender é arredondada para cima no satoshi e o saldo
  recebe exatamente o valor solicitado (FR-026).
- Q: A "cotação do momento" é buscada em tempo real ou pode ser a última obtida dentro de uma
  idade máxima? → A: Última cotação obtida com até 60 s; se mais antiga, nova busca na fonte;
  se a fonte falhar, erro de cotação indisponível (FR-018).
- Q: O percentual de variação compara a cotação de venda usada na compra com a cotação de compra
  atual (com spread) ou preços do mesmo tipo? → A: Cotação usada na compra (venda) → cotação
  de compra atual, incluindo o spread (FR-025).
- Q: Quais regras de validação valem para valores de compra e resgate? → A: Mesma regra do
  depósito: > 0, no máximo 2 casas decimais (mínimo R$ 0,01), sem arredondar a entrada;
  compra que resulte em menos de 1 satoshi é recusada (FR-041).
- Q: No extrato personalizado, como tratar datas ausentes, qual o intervalo máximo e há
  paginação? → A: Datas opcionais e independentes (nenhuma → últimos 90 dias; só inicial → até
  hoje; só final → 90 dias até ela); máximo de 366 dias; sem paginação (FR-034, FR-035).

## User Scenarios & Testing *(mandatory)*

> Ator único: **Cliente**. Não existe perfil administrativo neste escopo.
>
> Terminologia de cotação (ponto de vista da plataforma):
> - **Cotação de venda**: preço pelo qual a plataforma vende BTC ao cliente; usada quando o
>   cliente **compra**.
> - **Cotação de compra**: preço pelo qual a plataforma compra BTC do cliente; usada quando o
>   cliente **vende/resgata** e para avaliar o valor atual dos investimentos.

### User Story 1 - Cadastro e login (Priority: P1)

Uma pessoa cria uma conta informando nome, e-mail e senha. Em seguida faz login com e-mail e
senha e recebe um token de acesso, que deve ser apresentado em todas as demais operações.

**Why this priority**: sem conta e autenticação nenhuma outra operação é possível; é a base de
isolamento entre clientes.

**Independent Test**: cadastrar uma conta, fazer login, usar o token para acessar uma operação
protegida e verificar que, sem token, a mesma operação é recusada.

**Acceptance Scenarios**:

1. **Given** um e-mail ainda não cadastrado, **When** a pessoa se cadastra com nome, e-mail e
   senha válidos, **Then** a conta é criada com saldo zero e a resposta não contém a senha.
2. **Given** uma conta existente com o e-mail X, **When** alguém tenta se cadastrar com o e-mail
   X (inclusive com variação de maiúsculas/minúsculas), **Then** o cadastro é recusado com erro
   de e-mail já cadastrado.
3. **Given** uma conta existente, **When** o cliente faz login com e-mail e senha corretos,
   **Then** recebe um token de acesso válido.
4. **Given** credenciais com senha errada ou e-mail inexistente, **When** o login é tentado,
   **Then** a resposta é o mesmo erro genérico de credenciais inválidas nos dois casos.
5. **Given** uma operação protegida, **When** ela é chamada sem token, com token malformado,
   adulterado ou expirado, **Then** é recusada com erro de não autenticado.

---

### User Story 2 - Depósito em reais (Priority: P1)

O cliente informa um valor positivo em reais, que é creditado imediatamente no saldo. O
cliente recebe um e-mail informando o valor depositado, e o depósito aparece no extrato com
data e hora.

**Why this priority**: sem saldo não há como investir; é o ponto de entrada de recursos.

**Independent Test**: com uma conta autenticada, depositar R$ 100,00 e verificar que o saldo
aumentou exatamente R$ 100,00 e que um e-mail de depósito foi solicitado.

**Acceptance Scenarios**:

1. **Given** saldo de R$ 50,00, **When** o cliente deposita R$ 100,00, **Then** o saldo passa a
   R$ 150,00 e um e-mail com o valor depositado é enviado ao cliente.
2. **Given** qualquer saldo, **When** o cliente tenta depositar valor zero, negativo, não
   numérico ou com mais de 2 casas decimais, **Then** o depósito é recusado com erro de valor
   inválido e o saldo não muda.
3. **Given** um depósito realizado, **When** o cliente consulta o extrato, **Then** o depósito
   aparece com valor, data e hora.

---

### User Story 3 - Consulta de saldo (Priority: P1)

O cliente consulta o saldo disponível em reais da própria conta.

**Why this priority**: o cliente precisa saber quanto pode investir.

**Independent Test**: após depósitos e compras conhecidos, consultar o saldo e conferir o valor
exato esperado.

**Acceptance Scenarios**:

1. **Given** uma conta recém-criada, **When** o saldo é consultado, **Then** retorna R$ 0,00.
2. **Given** depósitos de R$ 300,00 e uma compra de R$ 120,00, **When** o saldo é consultado,
   **Then** retorna R$ 180,00.

---

### User Story 4 - Cotação atual (Priority: P1)

O cliente consulta a cotação atual do bitcoin: preço de compra, preço de venda (em reais) e o
instante a que a cotação se refere.

**Why this priority**: é a informação necessária para decidir comprar ou vender.

**Independent Test**: consultar a cotação e verificar que retorna os dois preços positivos e um
instante não posterior ao momento da consulta.

**Acceptance Scenarios**:

1. **Given** a fonte de cotação disponível, **When** o cliente consulta a cotação, **Then**
   recebe preço de compra, preço de venda e o instante da cotação.
2. **Given** a fonte de cotação indisponível e nenhuma cotação recente válida, **When** o
   cliente consulta a cotação, **Then** recebe erro explícito de cotação indisponível.

---

### User Story 5 - Compra de bitcoin (Priority: P1)

O cliente informa um valor em reais a investir. O sistema converte pela cotação de venda do
momento, debita o valor do saldo e registra um investimento com data da compra, valor investido,
cotação usada e quantidade de BTC adquirida. O cliente recebe e-mail com o valor investido e a
quantidade de BTC comprada.

**Why this priority**: é a operação central do produto.

**Independent Test**: depositar R$ 1.000,00, comprar R$ 500,00 com cotação de venda conhecida e
verificar saldo, investimento registrado, quantidade de BTC e e-mail.

**Acceptance Scenarios**:

1. **Given** saldo de R$ 1.000,00 e cotação de venda de R$ 500.000,00, **When** o cliente compra
   R$ 500,00, **Then** o saldo passa a R$ 500,00, é registrado um investimento de R$ 500,00 com
   0,00100000 BTC e cotação R$ 500.000,00, e um e-mail com esses dados é enviado.
2. **Given** saldo de R$ 100,00, **When** o cliente tenta comprar R$ 100,01, **Then** a compra é
   recusada com erro de saldo insuficiente e nada é alterado (saldo, investimentos, extrato).
3. **Given** valor zero, negativo, não numérico ou com mais de 2 casas decimais, **When** a
   compra é tentada, **Then** é recusada com erro de valor inválido, sem efeito.
4. **Given** cotação indisponível, **When** a compra é tentada, **Then** é recusada com erro de
   cotação indisponível, sem efeito.
5. **Given** saldo de R$ 100,00, **When** duas compras de R$ 100,00 são solicitadas
   simultaneamente, **Then** exatamente uma é aceita e a outra recusada por saldo insuficiente.

---

### User Story 6 - Posição dos investimentos (Priority: P2)

O cliente lista seus investimentos ativos com data de compra, valor investido em reais, cotação
do BTC na compra, percentual de variação do preço do bitcoin desde a compra até a cotação atual
e valor bruto atual do investimento em reais.

**Why this priority**: permite acompanhar o resultado, mas depende de já haver compras.

**Independent Test**: com investimentos de cotações conhecidas e uma cotação atual conhecida,
listar a posição e conferir variação e valor bruto calculados.

**Acceptance Scenarios**:

1. **Given** um investimento de R$ 500,00 com 0,00100000 BTC comprado a R$ 500.000,00, e cotação
   de compra atual de R$ 550.000,00, **When** a posição é consultada, **Then** o investimento
   aparece com variação de +10,00% e valor bruto atual de R$ 550,00.
2. **Given** um investimento comprado com cotação de venda R$ 500.000,00, quando a cotação de
   compra era R$ 495.000,00, e cotações inalteradas, **When** a posição é consultada,
   **Then** a variação é −1,00% e o valor bruto é R$ 495,00 por 0,001 BTC.
3. **Given** um cliente sem investimentos ativos, **When** a posição é consultada, **Then**
   retorna lista vazia.
4. **Given** investimentos já totalmente resgatados, **When** a posição é consultada, **Then**
   eles não aparecem.

---

### User Story 7 - Venda (resgate) de bitcoin (Priority: P2)

O cliente informa um valor em reais que deseja resgatar. O sistema liquida os investimentos do
mais antigo para o mais recente, pela cotação de compra do momento, até atingir o valor
desejado, e credita o valor resgatado no saldo. Se um investimento for liquidado apenas
parcialmente, ele é encerrado por completo e o residual é reinvestido automaticamente como um
novo investimento usando a cotação original daquele investimento; resgate e reinvestimento
aparecem no extrato como transações distintas. O cliente recebe e-mail com a quantidade de BTC
vendida e o valor resgatado.

**Why this priority**: completa o ciclo de investimento, mas só é útil após compras.

**Independent Test**: com dois investimentos de cotações conhecidas, resgatar um valor que
consuma o primeiro inteiro e parte do segundo, e verificar saldo, investimentos remanescentes,
extrato e e-mail.

**Acceptance Scenarios**:

1. **Given** investimentos A (mais antigo) e B, cotação de compra atual tal que A vale R$ 300,00
   e B vale R$ 400,00, **When** o cliente resgata R$ 300,00, **Then** A é totalmente liquidado,
   B permanece intacto e o saldo aumenta R$ 300,00.
2. **Given** o mesmo cenário, **When** o cliente resgata R$ 500,00, **Then** A é totalmente
   liquidado, B é encerrado e seu residual é reinvestido como novo investimento com a cotação
   original de B, o saldo aumenta exatamente R$ 500,00 e o extrato mostra o resgate e o
   reinvestimento como transações distintas.
3. **Given** um investimento B de 0,00100000 BTC comprado a R$ 400.000,00 (R$ 400,00
   investidos) e cotação de compra atual de R$ 500.000,00, **When** o cliente resgata
   R$ 200,00, **Then** são vendidos 0,00040000 BTC, B é encerrado e é criado um novo
   investimento com 0,00060000 BTC, cotação R$ 400.000,00, valor investido R$ 240,00 e a mesma
   data de compra de B, que continua sendo o primeiro na ordem de liquidação.
4. **Given** valor atual total dos investimentos de R$ 700,00, **When** o cliente tenta resgatar
   R$ 700,01, **Then** o resgate é recusado com erro de valor de resgate superior ao disponível
   e nada é alterado.
5. **Given** um resgate concluído, **Then** o cliente recebe e-mail com a quantidade de BTC
   vendida e o valor resgatado em reais.

---

### User Story 8 - Extrato (Priority: P2)

O cliente lista suas movimentações (depósitos, compras, resgates e reinvestimentos) com data e
hora e, quando aplicável, a cotação utilizada. Por padrão retorna os últimos 90 dias; o cliente
pode informar um intervalo de datas.

**Why this priority**: dá transparência e auditabilidade às operações.

**Independent Test**: realizar um depósito, uma compra e um resgate e verificar que os três
aparecem no extrato com os dados corretos e ordenados cronologicamente.

**Acceptance Scenarios**:

1. **Given** movimentações há 10 dias e há 100 dias, **When** o extrato é consultado sem
   intervalo, **Then** apenas a de 10 dias aparece.
2. **Given** um intervalo de datas informado, **When** o extrato é consultado, **Then** aparecem
   somente as movimentações dentro do intervalo (datas inclusivas).
3. **Given** apenas a data inicial de 30 dias atrás, **When** o extrato é consultado, **Then**
   aparecem as movimentações desde essa data até hoje.
4. **Given** data inicial posterior à final, datas inválidas ou intervalo maior que 366 dias,
   **When** o extrato é consultado, **Then** retorna erro de intervalo inválido.

---

### User Story 9 - Volume diário (Priority: P3)

O cliente consulta o total de BTC comprado e o total de BTC vendido no dia corrente,
considerando todos os clientes da plataforma.

**Why this priority**: informação de mercado complementar, não essencial ao ciclo de
investimento.

**Independent Test**: dois clientes realizam compras e vendas no dia; o volume consultado
corresponde à soma exata das quantidades.

**Acceptance Scenarios**:

1. **Given** compras de 0,001 e 0,002 BTC e venda de 0,0005 BTC hoje por clientes distintos,
   **When** o volume diário é consultado, **Then** retorna 0,003 BTC comprados e 0,0005 BTC
   vendidos.
2. **Given** nenhuma operação hoje, **When** o volume é consultado, **Then** retorna zero para
   ambos.
3. **Given** a consulta de volume, **Then** a resposta não expõe dados individuais de nenhum
   cliente.

---

### User Story 10 - Histórico de cotação (Priority: P3)

O cliente consulta os preços de compra e de venda do bitcoin das últimas 24 horas, em pontos a
cada 10 minutos alinhados ao relógio (8:00, 8:10, 8:20...). O sistema registra a cotação
continuamente nessa frequência e expurga automaticamente registros com mais de 90 dias.

**Why this priority**: apoio à decisão, não essencial ao ciclo de investimento.

**Independent Test**: com registros conhecidos nas últimas 24 horas, consultar o histórico e
verificar pontos, alinhamento e ordem.

**Acceptance Scenarios**:

1. **Given** o sistema registrando cotações há mais de 24 horas, **When** o histórico é
   consultado, **Then** retorna até 144 pontos, cada um em um minuto múltiplo de 10, em ordem
   cronológica, com preço de compra e de venda.
2. **Given** uma janela em que a fonte de cotação esteve indisponível, **When** o histórico é
   consultado, **Then** os pontos ausentes são omitidos (não são inventados).
3. **Given** registros com mais de 90 dias, **When** o expurgo automático é executado, **Then**
   esses registros deixam de existir.

---

### Edge Cases

- Cadastro com e-mail em formato inválido, nome vazio ou senha abaixo da política mínima →
  erro de validação específico do campo.
- Cadastro concorrente com o mesmo e-mail → apenas uma conta é criada.
- Token válido de conta inexistente → tratado como não autenticado.
- Cliente tenta acessar recurso de outra conta (ex.: identificador de investimento alheio) →
  tratado como inexistente, sem revelar que pertence a outro cliente.
- Compra cujo valor resulta em quantidade de BTC menor que 0,00000001 → recusada como valor
  inválido.
- Compra ou resgate com valor como 10,005, 0, −5 ou texto → recusado com erro de valor
  inválido, sem arredondamento e sem efeito (FR-041).
- Resgate por cliente sem investimentos ativos → recusado como valor superior ao disponível.
- Resgate de valor exatamente igual ao valor atual total → todos os investimentos são
  liquidados, sem reinvestimento residual.
- Resgate cujo valor não corresponde a um número inteiro de satoshis (ex.: R$ 100,00 a
  R$ 350.000,00) → são vendidos 0,00028572 BTC (arredondado para cima) e creditados
  exatamente R$ 100,00.
- Resgate e compra concorrentes do mesmo cliente → executados de forma consistente, sem saldo
  negativo nem BTC vendido em duplicidade.
- Falha no envio de e-mail → a operação financeira permanece válida; a falha não desfaz nem
  bloqueia a operação.
- Fonte de cotação fora do ar e última cotação com mais de 60 segundos → consulta de cotação,
  compra, resgate e posição retornam erro de cotação indisponível.
- Virada do dia durante a consulta de volume → considera o dia corrente no fuso de referência.

## Requirements *(mandatory)*

### Functional Requirements

**Contas e autenticação**

- **FR-001**: O sistema MUST permitir cadastro com nome, e-mail e senha, criando a conta com
  saldo de R$ 0,00.
- **FR-002**: O sistema MUST garantir unicidade de e-mail por conta, sem distinção de
  maiúsculas/minúsculas.
- **FR-003**: O sistema MUST validar formato de e-mail, nome não vazio e senha com no mínimo 8
  caracteres.
- **FR-004**: O sistema MUST NOT armazenar nem retornar a senha em formato legível.
- **FR-005**: O sistema MUST autenticar por e-mail e senha e emitir um token de acesso com
  validade limitada.
- **FR-006**: Credenciais inválidas MUST resultar em um único erro genérico, idêntico para
  e-mail inexistente e senha incorreta.
- **FR-007**: Todas as operações, exceto cadastro e login, MUST exigir token válido; token
  ausente, malformado, adulterado ou expirado MUST resultar em erro de não autenticado.
- **FR-008**: Toda operação MUST atuar exclusivamente sobre a conta identificada pelo token; um
  cliente MUST NOT acessar ou alterar dados de outro.

**Saldo e depósito**

- **FR-009**: O cliente MUST poder depositar um valor positivo em reais, com no máximo 2 casas
  decimais, creditado imediatamente ao saldo.
- **FR-010**: Cada depósito MUST gerar uma movimentação no extrato com valor, data e hora.
- **FR-011**: O sistema MUST enviar e-mail ao cliente informando o valor depositado.
- **FR-012**: O cliente MUST poder consultar seu saldo disponível em reais.
- **FR-013**: O saldo MUST NOT ficar negativo em nenhuma circunstância, inclusive sob operações
  concorrentes.

**Cotação**

- **FR-014**: O cliente MUST poder consultar a cotação atual do bitcoin com preço de compra,
  preço de venda (em reais) e o instante da cotação.
- **FR-015**: O sistema MUST registrar a cotação a cada 10 minutos, em instantes alinhados ao
  relógio (minutos 00, 10, 20, 30, 40, 50).
- **FR-016**: O cliente MUST poder consultar o histórico de preços de compra e de venda das
  últimas 24 horas, em ordem cronológica, um ponto por intervalo de 10 minutos registrado.
- **FR-017**: O sistema MUST expurgar automaticamente registros de cotação com mais de 90 dias.
- **FR-018**: A cotação atual (usada na consulta de cotação, compra, resgate e posição) MUST ser
  a última obtida da fonte externa, desde que tenha no máximo 60 segundos; se for mais antiga, o
  sistema MUST buscar uma nova na fonte. Se a fonte falhar e não houver cotação com até 60
  segundos, a operação MUST falhar com erro explícito de cotação indisponível, sem efeito.

**Compra**

- **FR-019**: O cliente MUST poder comprar BTC informando um valor positivo em reais; a
  quantidade adquirida MUST ser calculada pela cotação de venda do momento.
- **FR-020**: Uma compra MUST debitar o valor do saldo e registrar um investimento com data e
  hora da compra, valor investido, cotação usada e quantidade de BTC — tudo de forma atômica.
- **FR-021**: Compra com valor superior ao saldo disponível MUST ser recusada com erro de saldo
  insuficiente, sem qualquer efeito.
- **FR-022**: Cada compra MUST gerar movimentação no extrato com valor, quantidade de BTC,
  cotação usada, data e hora.
- **FR-023**: O sistema MUST enviar e-mail informando o valor investido em reais e a
  quantidade de BTC comprada.

**Posição**

- **FR-024**: O cliente MUST poder listar seus investimentos ativos com: data de compra, valor
  investido em reais, cotação na compra, percentual de variação do preço e valor bruto atual em
  reais.
- **FR-025**: O valor bruto atual MUST ser calculado como quantidade de BTC × cotação de compra
  atual; o percentual de variação MUST ser (cotação de compra atual ÷ cotação usada na compra
  − 1) × 100, exibido com 2 casas decimais, incluindo portanto o spread entre venda e compra
  (logo após a compra a variação tende a ser negativa).

**Venda (resgate)**

- **FR-026**: O cliente MUST poder resgatar um valor positivo em reais; o sistema MUST calcular a
  quantidade total de BTC a vender como valor solicitado ÷ cotação de compra do momento,
  arredondada para cima no satoshi, retirá-la dos investimentos do mais antigo para o mais
  recente e creditar ao saldo exatamente o valor solicitado. A fração inferior a 1 satoshi
  resultante do arredondamento não é devolvida ao cliente.
- **FR-027**: O valor resgatado MUST ser creditado ao saldo em reais de forma atômica com a
  liquidação dos investimentos.
- **FR-028**: Quando um investimento for liquidado parcialmente, o sistema MUST vender apenas
  a quantidade de BTC necessária para completar o valor solicitado, encerrar o investimento por
  completo e reinvestir automaticamente a quantidade de BTC não vendida como novo investimento,
  com a cotação original daquele investimento e valor investido proporcional
  (quantidade residual × cotação original). A quantidade total de BTC do cliente MUST diminuir
  exatamente pela quantidade vendida.
- **FR-029**: O novo investimento gerado por reinvestimento MUST herdar a data de compra do
  investimento original e manter sua posição na ordem de liquidação (do mais antigo para o mais
  recente).
- **FR-030**: Resgate e reinvestimento MUST aparecer no extrato como transações distintas, com
  data, hora, quantidade de BTC e cotação utilizada.
- **FR-031**: Resgate de valor superior ao valor atual total dos investimentos ativos MUST ser
  recusado com erro explícito, sem efeito.
- **FR-032**: O sistema MUST enviar e-mail informando a quantidade de BTC vendida e o valor
  resgatado em reais.

**Extrato**

- **FR-033**: O cliente MUST poder listar suas movimentações (depósitos, compras, resgates e
  reinvestimentos) em ordem cronológica, com data, hora, valor em reais e, quando aplicável,
  quantidade de BTC e cotação utilizada.
- **FR-034**: As datas inicial e final do extrato MUST ser opcionais e independentes, ambas
  inclusivas: sem nenhuma, MUST retornar os últimos 90 dias até hoje; só a inicial, da data
  inicial até hoje; só a final, os 90 dias que terminam na data final; com as duas, o
  intervalo entre elas. O extrato MUST retornar todas as movimentações do intervalo em uma
  única resposta, sem paginação.
- **FR-035**: Datas malformadas, data inicial posterior à final ou intervalo resultante maior
  que 366 dias MUST resultar em erro de intervalo inválido.

**Volume diário**

- **FR-036**: O cliente MUST poder consultar o total de BTC comprado e o total de BTC vendido
  no dia corrente, somando as operações de todos os clientes, sem expor dados individuais.

**Regras transversais**

- **FR-037**: Valores em reais MUST ser representados com exatidão em centavos (2 casas) e
  quantidades de BTC em satoshis (8 casas), sem perda de precisão; quando uma conversão gerar
  mais casas que o permitido, a regra de arredondamento MUST ser única e determinística (ver
  Assumptions).
- **FR-038**: Erros previsíveis MUST ter respostas distintas e previsíveis, ao menos: dados de
  cadastro inválidos, e-mail já cadastrado, credenciais inválidas, não autenticado, valor
  inválido, saldo insuficiente, resgate acima do disponível, intervalo de datas inválido e
  cotação indisponível.
- **FR-039**: Falhas no envio de e-mail MUST NOT desfazer nem impedir a operação financeira que
  as originou.
- **FR-040**: Operações financeiras recusadas MUST NOT produzir nenhum efeito parcial (saldo,
  investimentos, extrato ou e-mail).
- **FR-041**: Todo valor em reais informado pelo cliente (depósito, compra e resgate) MUST ser
  numérico, maior que zero e ter no máximo 2 casas decimais (mínimo R$ 0,01); caso contrário
  MUST ser recusado com erro de valor inválido. O sistema MUST NOT arredondar ou truncar o valor
  informado. Compra cuja quantidade de BTC resulte em menos de 1 satoshi MUST ser recusada com
  erro de valor inválido. Não há valor mínimo além desses.

### Key Entities

- **Conta (Cliente)**: pessoa titular; nome, e-mail único, credencial protegida, saldo em
  reais, data de criação.
- **Investimento**: posição em BTC de uma conta; data/hora da compra (herdada do original em
  reinvestimentos), valor investido em reais, cotação usada, quantidade de BTC, situação
  (ativo/encerrado), origem (compra ou reinvestimento) e referência ao investimento de origem
  quando for reinvestimento.
- **Movimentação (item de extrato)**: registro imutável de depósito, compra, resgate ou
  reinvestimento; data/hora, tipo, valor em reais, quantidade de BTC e cotação quando
  aplicável, conta associada.
- **Cotação**: preço de compra e preço de venda do BTC em reais em um instante; os registros
  alinhados a 10 minutos compõem o histórico e são retidos por 90 dias.
- **Notificação por e-mail**: mensagem enviada ao cliente após depósito, compra ou resgate,
  com os valores da operação.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um novo cliente consegue se cadastrar, fazer login e realizar o primeiro depósito
  em menos de 2 minutos.
- **SC-002**: Em 100% dos cenários de teste, o saldo de cada conta é exatamente igual a
  depósitos − compras + resgates, ao centavo.
- **SC-003**: Em 100% dos cenários de teste, a quantidade de BTC ativa de cada conta é
  exatamente igual a comprado − vendido, ao satoshi (reinvestimentos não alteram a quantidade).
- **SC-004**: 0 ocorrências de acesso a dados de outra conta em testes de isolamento.
- **SC-005**: 100% das operações recusadas (saldo insuficiente, resgate acima do disponível,
  valor inválido, cotação indisponível) deixam o estado da conta inalterado.
- **SC-006**: 95% das operações do cliente são concluídas em até 2 segundos sob uso normal.
- **SC-007**: Com a fonte de cotação disponível, o histórico de 24 horas contém ao menos 99% dos
  144 pontos esperados.
- **SC-008**: Nenhum registro de cotação permanece armazenado mais de 24 horas após completar
  90 dias.
- **SC-009**: 95% dos e-mails de notificação chegam ao cliente em até 5 minutos após a operação.
- **SC-010**: As respostas de login para e-mail inexistente e para senha incorreta são
  indistinguíveis em conteúdo.

## Assumptions

- A cotação é obtida de uma fonte externa de mercado; o sistema não define preços. Uma cotação
  é considerada atual se tiver no máximo 60 segundos (FR-018); o registro a cada 10 minutos
  serve apenas ao histórico.
- Precisão: reais com 2 casas decimais; BTC com 8 casas (satoshi). Na compra, a quantidade de
  BTC é arredondada para baixo (truncada) em 8 casas; no resgate, a quantidade vendida é
  arredondada para cima em 8 casas e o crédito é exatamente o valor solicitado (FR-026); valores
  derivados exibidos em reais (valor bruto) são arredondados para baixo em 2 casas. O cliente
  nunca recebe mais do que o valor real equivalente.
- "Dia corrente" (volume diário) e as datas do extrato seguem o horário de Brasília
  (America/Sao_Paulo); o extrato com intervalo usa dias completos.
- Reinvestimentos não contam como compra no volume diário; o volume vendido considera apenas a
  quantidade de BTC efetivamente vendida no resgate.
- A política mínima de senha é de 8 caracteres; recuperação de senha e verificação de e-mail
  estão fora de escopo.
- O token de acesso tem validade limitada (ex.: 1 hora), definida no Plan; não há refresh nem
  logout neste escopo.
- Não há limite superior de valor para depósito.
- O envio de e-mail é feito por um serviço externo e pode ser assíncrono; a operação é
  confirmada ao cliente independentemente da entrega do e-mail.
- Registros financeiros (contas, investimentos, extrato) não são expurgados; apenas o histórico
  de cotação tem retenção de 90 dias.
- Fora de escopo: transferência bancária real, saque de reais para fora da plataforma, múltiplas
  moedas ou criptoativos, perfil administrativo, recuperação de senha, verificação de e-mail,
  taxas e impostos.
