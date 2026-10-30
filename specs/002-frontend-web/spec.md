# Feature Specification: Frontend Web do Cliente — Plataforma de Investimento em Bitcoins

**Feature Branch**: `002-frontend-web` (diretório de spec; nenhuma branch foi criada por este comando — o trabalho segue na branch atual `frontend/planejamento`)

**Created**: 2026-10-30

**Status**: Ready for implementation (clarificada em 2026-10-30; plan e tasks gerados)

**Input**: User description: "Frontend web da plataforma de investimento em bitcoins: a interface pela qual o cliente usa todas as operações da API já entregue na feature 001." (descrição completa com contexto e limites, atores, nove user stories, regras transversais, navegação, critérios de sucesso e fora de escopo fornecida pelo usuário)

> **Contexto e limites**
>
> - A API da feature 001 (`specs/001-bitcoin-investment-api/spec.md`) está concluída e é a
>   **única fonte de verdade** das regras de negócio: compra, resgate do mais antigo para o mais
>   recente, reinvestimento, arredondamentos, extrato, volume, histórico e cotação atual
>   (≤ 60 s). Esta spec **não redefine** essas regras; quando precisa delas, referencia os
>   requisitos da 001 como **FR-0xx da 001**. Os requisitos desta spec são numerados
>   **FR-0xx** sem sufixo.
> - Esta feature **não altera** o comportamento da API. Onde um requisito da interface precisaria
>   de algo que a API não oferece, isso está registrado em **Dependencies** como dependência em
>   aberto, e a interface adota o comportamento ali descrito em vez de inventar regra.
> - O expurgo de dados com mais de 90 dias e o registro da cotação a cada 10 minutos pertencem ao
>   backend e estão fora do escopo; a interface exibe apenas o que a API devolve.
> - Esta spec descreve **o quê** e **por quê**. Tecnologias, bibliotecas, rotas, formatos de
>   payload e armazenamento no dispositivo pertencem ao Plan.
>
> **Atores**
>
> - **Visitante** (não autenticado): acessa somente Login e Cadastro.
> - **Cliente** (autenticado): acessa todas as demais telas, sempre e somente com os próprios
>   dados.
>
> **Terminologia de cotação** (mesma da 001, ponto de vista da plataforma)
>
> - **Cotação de venda**: preço pelo qual a plataforma vende BTC ao cliente; usada quando o
>   cliente **compra**.
> - **Cotação de compra**: preço pelo qual a plataforma compra BTC do cliente; usada quando o
>   cliente **vende/resgata** e para avaliar o valor atual dos investimentos.
>
> **Telas**: Login, Cadastro, Dashboard, Depósito, Compra, Venda, Posição, Extrato, Mercado.

## Clarifications

### Session 2026-10-30

- Q: No "Resumo da carteira" do Dashboard, quando só uma das consultas (saldo ou posição) falha
  por motivo diferente de cotação indisponível, o que o bloco mostra e o que "tentar de novo"
  recarrega? → A: O bloco mostra a parte que carregou e, no lugar da que falhou, o aviso com
  "tentar de novo" que recarrega somente a consulta que falhou (FR-018).
- Q: Quando a sessão expira com uma prévia de compra ou venda na tela, antes de "Confirmar",
  em que momento a interface interrompe? → A: No instante da expiração, mesmo sem ação do
  cliente: fecha a prévia, avisa, leva ao Login e, após entrar, volta à tela de Compra/Venda
  vazia (FR-008, FR-011).
- Q: Na variação total do Dashboard, "truncada em 2 casas" corta em direção a zero ou sempre
  para baixo quando negativa? → A: Sempre para baixo (em direção a −∞): +1,239% → +1,23% e
  −1,239% → −1,24%; o cliente nunca vê variação mais favorável que a real (FR-016, FR-055).
- Q: Na atualização automática da cotação (60 s), os valores derivados já exibidos (prévia de
  compra/venda, valor disponível para resgate, totais do resumo do Dashboard) são recalculados ou
  congelados? → A: Recalculados automaticamente a cada atualização de cotação; sempre refletem a
  cotação exibida, com o horário dela ao lado (FR-048).
- Q: Qual forma a alternativa acessível ao gráfico de cotação deve ter (Mercado e Dashboard)?
  → A: Tabela completa (horário, compra, venda, um ponto por linha, lacunas sinalizadas),
  acessível por um controle "ver como tabela" ao lado do gráfico, nas duas telas (FR-047).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Cadastro, login e sessão (Priority: P1)

Um visitante cria sua conta informando nome, e-mail, senha e confirmação de senha, entra
automaticamente e chega ao Dashboard. Um cliente já cadastrado entra com e-mail e senha. Em
qualquer tela autenticada o cliente pode sair. Quando a sessão expira (o acesso vale 1 hora e não
há renovação), a interface avisa, leva ao login e, após novo login, devolve o cliente à tela em
que estava. Nenhuma operação financeira é reenviada automaticamente em nenhuma dessas situações.

**Why this priority**: sem conta e sessão nenhuma outra tela é acessível; é a base do isolamento
entre clientes e da proteção dos dados no dispositivo.

**Independent Test**: cadastrar uma conta nova e verificar a chegada ao Dashboard; sair; entrar
de novo; forçar a expiração da sessão numa tela protegida e verificar o aviso, o retorno ao login
e a volta à tela de origem. Entrega valor por si só: acesso seguro à plataforma.

**Acceptance Scenarios**:

1. **Given** um visitante na tela de Cadastro, **When** preenche nome, e-mail, senha e
   confirmação válidos e confirma, **Then** a conta é criada, o cliente entra automaticamente e
   vê o Dashboard com saldo R$ 0,00.
2. **Given** um visitante digitando no Cadastro, **When** deixa o nome vazio ou com mais de 120
   caracteres, informa e-mail em formato inválido, senha com menos de 8 ou mais de 128
   caracteres, ou confirmação diferente da senha, **Then** a mensagem de erro aparece junto ao
   próprio campo, antes do envio, e o envio só é permitido quando nenhum campo tiver erro de
   formato.
3. **Given** dados aceitos pela validação de formato da interface, **When** a API recusa o
   cadastro por dados inválidos indicando o campo, **Then** a mensagem da interface aparece
   junto ao campo indicado e o restante do formulário é preservado.
4. **Given** um e-mail já cadastrado, **When** o visitante tenta se cadastrar com ele (em
   qualquer combinação de maiúsculas e minúsculas), **Then** vê a mensagem específica de e-mail
   já cadastrado com um atalho para o Login.
5. **Given** um cliente na tela de Login, **When** informa e-mail e senha corretos, **Then**
   entra e vê o Dashboard.
6. **Given** um cliente na tela de Login, **When** informa e-mail inexistente ou senha errada,
   **Then** vê uma única mensagem genérica de credenciais inválidas, idêntica nos dois casos,
   sem destacar qual campo errou.
7. **Given** muitas tentativas seguidas de login recusadas pelo limite da API, **When** o cliente
   tenta de novo, **Then** vê a mensagem pedindo para aguardar antes de tentar novamente.
8. **Given** um cliente autenticado em qualquer tela, **When** aciona "Sair", **Then** a sessão
   é encerrada no dispositivo, o cliente vê a tela de Login e nenhum dado seu (saldo,
   investimentos, movimentações, nome, e-mail) permanece visível ou acessível, inclusive ao usar
   o botão "voltar" do navegador.
9. **Given** um cliente na tela Extrato com a sessão expirada, **When** a interface detecta a
   expiração (pelo prazo conhecido ou por uma recusa de acesso da API), **Then** avisa que a
   sessão expirou, leva ao Login e, após novo login bem-sucedido, abre o Extrato.
10. **Given** um visitante sem sessão, **When** tenta abrir diretamente uma tela protegida (ex.:
    Posição), **Then** é levado ao Login e, após entrar, vê a tela pedida.
11. **Given** um cliente que confirmou uma compra e a sessão expirou antes da resposta,
    **When** a interface detecta a expiração, **Then** não reenvia a compra, avisa a expiração
    e, após o novo login, orienta a conferir saldo e extrato antes de tentar de novo.
12. **Given** um cliente com uma prévia de compra ou venda na tela e sem clicar em nada,
    **When** o prazo da sessão termina, **Then** a prévia é fechada no mesmo instante, o aviso
    de sessão expirada é exibido, o cliente vai ao Login e, após entrar, vê a tela de Compra ou
    Venda vazia; nenhuma operação é enviada.

---

### User Story 2 - Dashboard (Priority: P1)

Ao entrar, o cliente vê uma visão geral em quatro blocos independentes: resumo da carteira,
gráfico da cotação nas últimas 24 horas, volume do dia e últimas movimentações. Cada bloco
carrega, falha e se recupera sozinho.

**Why this priority**: é a tela inicial e o ponto de partida de todas as operações; concentra a
informação que o cliente mais consulta.

**Independent Test**: entrar com uma conta que tenha saldo, investimentos e movimentações e
conferir os quatro blocos; simular indisponibilidade da cotação e verificar que apenas os blocos
dependentes mostram aviso e opção de tentar de novo.

**Acceptance Scenarios**:

1. **Given** saldo de R$ 180,00 e investimentos ativos cujos valores investidos somam
   R$ 500,00 e cujos valores brutos atuais somam R$ 550,00, **When** o Dashboard é aberto,
   **Then** o resumo mostra saldo R$ 180,00, total investido R$ 500,00, valor bruto atual
   R$ 550,00, resultado +R$ 50,00 e variação total +10,00%.
2. **Given** total investido R$ 1.000,00 e valor bruto atual R$ 1.012,34, **When** o resumo é
   exibido, **Then** a variação total mostra +1,23% (arredondada para baixo em 2 casas, nunca
   para cima) e o resultado +R$ 12,34; com valor bruto atual R$ 987,61, mostra −1,24%
   (−1,239% arredondado para baixo, em direção a −∞) e o resultado −R$ 12,39.
3. **Given** um cliente sem investimentos ativos, **When** o Dashboard é aberto, **Then** o
   resumo mostra apenas o saldo e um convite para comprar bitcoin, com atalho para a Compra.
4. **Given** a cotação indisponível, **When** o Dashboard é aberto, **Then** no resumo o saldo
   continua visível e os totais de investimento mostram o aviso de cotação indisponível com
   opção de tentar de novo; o gráfico mostra o mesmo aviso; o volume do dia e as últimas
   movimentações carregam normalmente.
5. **Given** a consulta de posição falha por erro de rede ou servidor enquanto o saldo carrega,
   **When** o resumo da carteira é exibido, **Then** o saldo aparece normalmente, os totais de
   investimento mostram o aviso genérico com "tentar de novo", e acionar "tentar de novo"
   reconsulta apenas a posição, sem reconsultar o saldo nem os demais blocos.
6. **Given** 7 movimentações nos últimos 90 dias, **When** o Dashboard é aberto, **Then** o
   bloco de últimas movimentações mostra exatamente as 5 mais recentes, da mais recente para a
   mais antiga, e um atalho para o Extrato.
7. **Given** nenhuma movimentação nos últimos 90 dias, **When** o Dashboard é aberto, **Then**
   o bloco mostra a mensagem de lista vazia e o atalho para o Depósito.
8. **Given** um bloco em estado de erro, **When** o cliente aciona "tentar de novo" nesse bloco,
   **Then** apenas esse bloco recarrega; os demais permanecem como estavam.
9. **Given** o Dashboard aberto, **When** o gráfico é exibido, **Then** mostra as séries de
   compra e de venda das últimas 24 horas, com o controle "ver como tabela" que exibe a tabela
   completa dos mesmos pontos, e períodos sem registro aparecem como lacunas.

---

### User Story 3 - Depósito (Priority: P1)

O cliente informa um valor em reais no formato brasileiro e confirma. A interface deixa claro
que o depósito é simulado (não há transferência real). Ao concluir, mostra o valor depositado, o
novo saldo e o aviso de que um e-mail de confirmação será enviado.

**Why this priority**: sem saldo não há compra; é a primeira operação de um cliente novo.

**Independent Test**: com uma conta nova, depositar R$ 1.234,56 e verificar a mensagem de
sucesso, o novo saldo exibido (igual ao devolvido pela API) e o saldo do cabeçalho atualizado.

**Acceptance Scenarios**:

1. **Given** saldo de R$ 50,00, **When** o cliente informa "1.234,56" e confirma, **Then** vê a
   mensagem de sucesso com "R$ 1.234,56" depositados, o novo saldo "R$ 1.284,56" exatamente
   como devolvido pela API e o aviso de que um e-mail de confirmação será enviado; o saldo do
   cabeçalho passa a R$ 1.284,56.
2. **Given** a tela de Depósito, **When** o cliente informa "10,005", "0", valor negativo ou
   deixa o campo vazio, **Then** a mensagem de valor inválido aparece junto ao campo e a
   confirmação não é enviada; o valor digitado não é arredondado nem truncado (FR-041 da 001).
3. **Given** a tela de Depósito, **When** o cliente informa "1.000.000,00", **Then** o valor é
   aceito e exibido com separadores de milhar corretos, sem perda de precisão.
4. **Given** um valor válido, **When** o cliente aciona "Confirmar" duas vezes em sequência
   rápida, **Then** exatamente um depósito é realizado e o botão permanece bloqueado até a
   resposta chegar.
5. **Given** um depósito confirmado cuja resposta não chega (falha de rede ou tempo esgotado),
   **When** a interface detecta a falha, **Then** não reenvia o depósito e orienta o cliente a
   conferir o saldo e o extrato antes de tentar de novo.
6. **Given** a tela de Depósito, **When** é exibida, **Then** informa de forma visível que o
   depósito é simulado e não movimenta dinheiro real.

---

### User Story 4 - Saldo sempre visível (Priority: P1)

O saldo disponível em reais aparece no cabeçalho de todas as telas autenticadas e reflete cada
depósito, compra e venda, além de ser reconsultado ao navegar entre telas.

**Why this priority**: o saldo é a informação que o cliente mais precisa para decidir o que fazer;
mantê-lo correto em todo lugar evita operações recusadas e desconfiança.

**Independent Test**: fazer depósito, compra e venda e verificar que, após cada uma, o saldo do
cabeçalho é igual ao devolvido pela API; navegar entre telas e verificar que o saldo é
reconsultado.

**Acceptance Scenarios**:

1. **Given** uma compra concluída com novo saldo devolvido de R$ 500,00, **When** a confirmação
   é exibida, **Then** o cabeçalho mostra R$ 500,00 imediatamente, sem nova consulta.
2. **Given** o cliente no Dashboard, **When** navega para o Extrato, **Then** o saldo do
   cabeçalho é reconsultado e exibido.
3. **Given** a consulta de saldo indisponível, **When** o cabeçalho é exibido, **Then** indica
   que o saldo não pôde ser atualizado, mostra o último valor conhecido (se houver) marcado como
   desatualizado e oferece tentar de novo; nunca apresenta um valor desatualizado como atual.
4. **Given** qualquer tela autenticada em largura de 360 px, **When** exibida, **Then** o saldo
   e o botão "Sair" permanecem visíveis sem rolagem horizontal.

---

### User Story 5 - Compra de bitcoin (Priority: P1)

O cliente vê saldo disponível e cotação de venda atual com horário, informa um valor em reais,
revisa uma prévia com a quantidade estimada de BTC e confirma. A tela então exibe o resultado
oficial devolvido pela API.

**Why this priority**: é a operação central do produto.

**Independent Test**: com saldo e cotação conhecidos, informar um valor, conferir a prévia
(estimativa truncada em 8 casas), confirmar e verificar que o resultado exibido é idêntico ao
devolvido pela API e que o saldo do cabeçalho foi atualizado.

**Acceptance Scenarios**:

1. **Given** saldo de R$ 1.000,00 e cotação de venda de R$ 500.000,00 obtida às 13:10,
   **When** o cliente informa "500,00", **Then** a prévia mostra valor R$ 500,00, cotação de
   venda R$ 500.000,00 (13:10), quantidade estimada 0,00100000 BTC e o aviso de que a compra
   usará a cotação do momento da confirmação e o resultado pode diferir levemente.
2. **Given** cotação de venda de R$ 350.000,00, **When** o cliente informa "100,00", **Then**
   a estimativa é 0,00028571 BTC (truncada em 8 casas, nunca arredondada para cima).
3. **Given** a prévia exibida, **When** o cliente confirma, **Then** a tela mostra o resultado
   oficial devolvido pela API: valor investido, BTC comprado, cotação usada, data e hora em
   horário de Brasília e novo saldo; o saldo do cabeçalho é atualizado para o valor devolvido.
4. **Given** a cotação mudou entre a prévia e a confirmação, **When** o resultado oficial chega
   com quantidade diferente da estimativa, **Then** a tela exibe o resultado oficial como
   sucesso, sem tratar a diferença como erro.
5. **Given** a prévia de R$ 500,00 exibida com cotação de venda R$ 500.000,00, **When** a
   atualização automática traz cotação de venda R$ 520.000,00 às 13:11, **Then** a prévia passa
   a mostrar R$ 520.000,00 (13:11) e quantidade estimada 0,00096153 BTC sem ação do cliente.
6. **Given** saldo de R$ 100,00, **When** o cliente confirma uma compra de R$ 100,01, **Then** vê
   a mensagem específica de saldo insuficiente devolvida pela API, e o saldo do cabeçalho não
   muda.
7. **Given** um valor com formato válido que a API recusa como inválido por resultar em menos de
   1 satoshi, **When** a recusa chega, **Then** a interface informa que o valor é pequeno demais
   para comprar ao menos 0,00000001 BTC nessa cotação.
8. **Given** a cotação indisponível ou marcada como desatualizada, **When** a tela de Compra é
   exibida, **Then** a prévia e a confirmação ficam indisponíveis, com mensagem e opção de tentar
   de novo; ao obter cotação válida, voltam a ficar disponíveis.
9. **Given** a prévia exibida, **When** o cliente aciona "Confirmar" duas vezes em sequência
   rápida, **Then** exatamente uma compra é realizada.
10. **Given** uma compra confirmada cuja resposta não chega, **When** a interface detecta a
   falha, **Then** não reenvia e orienta a conferir saldo, posição e extrato antes de tentar de
   novo.

---

### User Story 6 - Posição dos investimentos (Priority: P2)

O cliente vê seus investimentos ativos na ordem em que seriam liquidados (mais antigo primeiro),
com totais no rodapé e uma explicação curta de por que a variação logo após a compra tende a ser
negativa.

**Why this priority**: permite acompanhar o resultado; depende de já haver compras.

**Independent Test**: com investimentos de cotações conhecidas, abrir a Posição e conferir a
ordem, os valores de cada linha (iguais aos devolvidos pela API), os totais e a atualização junto
com a cotação.

**Acceptance Scenarios**:

1. **Given** dois investimentos ativos, A comprado em 20/10/2026 e B em 25/10/2026, **When** a
   Posição é aberta, **Then** A aparece antes de B, e cada linha mostra data de compra, valor
   investido, quantidade de BTC, cotação do BTC na compra, percentual de variação e valor bruto
   atual exatamente como devolvidos pela API.
2. **Given** variações devolvidas de +10,00%, −1,00% e 0,00%, **When** exibidas, **Then** cada
   uma traz sinal e texto equivalente (ex.: "alta", "queda", "estável") além de qualquer cor, de
   modo que a direção seja compreensível sem cor.
3. **Given** investimentos com valores investidos R$ 500,00 e R$ 240,00 e valores brutos atuais
   R$ 550,00 e R$ 300,00, **When** a Posição é exibida, **Then** o rodapé mostra total investido
   R$ 740,00, valor bruto atual R$ 850,00 e resultado +R$ 110,00.
4. **Given** a Posição aberta, **When** exibida, **Then** há uma explicação curta de que a
   variação compara a cotação de venda usada na compra com a cotação de compra atual, incluindo
   o spread, e por isso tende a ser negativa logo após a compra (FR-025 da 001).
5. **Given** um cliente sem investimentos ativos, **When** abre a Posição, **Then** vê a
   mensagem de lista vazia e um atalho para a Compra.
6. **Given** a Posição aberta, **When** a cotação é atualizada (automaticamente a cada 60 s ou
   pelo botão de atualizar), **Then** a posição é reconsultada e as variações, valores brutos e
   totais passam a refletir a nova cotação, com o horário da cotação visível.
7. **Given** a cotação indisponível, **When** a Posição é aberta, **Then** mostra o aviso de
   cotação indisponível com opção de tentar de novo, sem exibir valores calculados localmente.

---

### User Story 7 - Venda (resgate) (Priority: P2)

O cliente vê o valor disponível para resgate e a cotação de compra atual com horário, informa um
valor em reais, revisa a prévia com a quantidade estimada de BTC a vender e confirma. A tela
explica em linguagem simples a regra de liquidação e reinvestimento, sem simular quais
investimentos serão afetados, e exibe o resultado oficial devolvido pela API, incluindo o
reinvestimento quando houver.

**Why this priority**: completa o ciclo de investimento; só é útil após compras.

**Independent Test**: com investimentos conhecidos, informar um valor, conferir a prévia
(estimativa arredondada para cima em 8 casas), confirmar e verificar que o resultado exibido,
inclusive o reinvestimento, é idêntico ao devolvido pela API.

**Acceptance Scenarios**:

1. **Given** investimentos ativos cujos valores brutos atuais somam R$ 700,00 e cotação de compra
   de R$ 350.000,00 obtida às 14:00, **When** a tela de Venda é aberta, **Then** mostra "valor
   disponível para resgate R$ 700,00" e a cotação de compra R$ 350.000,00 (14:00); na
   atualização automática seguinte, o valor disponível e a prévia (se exibida) são recalculados
   com a nova cotação e o novo horário, sem ação do cliente.
2. **Given** cotação de compra de R$ 350.000,00, **When** o cliente informa "100,00", **Then** a
   prévia mostra valor solicitado R$ 100,00, cotação de compra R$ 350.000,00 e quantidade
   estimada a vender 0,00028572 BTC (arredondada para cima em 8 casas), com o aviso de que a
   venda usará a cotação do momento da confirmação.
3. **Given** a tela de Venda aberta, **When** exibida, **Then** explica, em linguagem simples,
   que os investimentos são vendidos do mais antigo para o mais recente; que um investimento
   vendido só em parte é encerrado e o restante é reinvestido com a cotação original; e que as
   duas operações aparecem no extrato. A tela não indica quais investimentos serão afetados.
4. **Given** um resgate que liquida parcialmente um investimento, **When** o resultado oficial
   chega, **Then** a tela mostra valor resgatado, BTC vendido, cotação usada, data e hora em
   horário de Brasília, novo saldo e o reinvestimento gerado com quantidade de BTC e cotação
   original, todos exatamente como devolvidos pela API.
5. **Given** um resgate que liquida investimentos inteiros sem resto, **When** o resultado chega,
   **Then** a tela mostra o resultado sem a seção de reinvestimento.
6. **Given** valor disponível de R$ 700,00, **When** o cliente confirma um resgate de R$ 700,01,
   **Then** vê a mensagem específica de valor acima do disponível devolvida pela API.
7. **Given** um cliente sem investimentos ativos, **When** abre a tela de Venda, **Then** vê a
   mensagem de que não há investimentos para resgatar, com atalho para a Compra, e o formulário
   de resgate fica indisponível.
8. **Given** a cotação indisponível ou desatualizada, **When** a tela de Venda é exibida,
   **Then** a prévia e a confirmação ficam indisponíveis, com mensagem e opção de tentar de novo.
9. **Given** a prévia exibida, **When** o cliente aciona "Confirmar" duas vezes em sequência
   rápida, **Then** exatamente um resgate é realizado.

---

### User Story 8 - Extrato (Priority: P2)

O cliente consulta suas movimentações dos últimos 90 dias por padrão, pode filtrar por data
inicial e/ou final, e vê o período efetivamente consultado. Cada movimentação mostra tipo, data e
hora em horário de Brasília, valor em reais e, quando aplicável, quantidade de BTC e cotação.

**Why this priority**: dá transparência e auditabilidade às operações.

**Independent Test**: realizar depósito, compra e resgate parcial, abrir o Extrato e verificar
que as quatro movimentações (incluindo o reinvestimento) aparecem com os dados corretos, da mais
recente para a mais antiga; aplicar filtros válidos e inválidos e conferir período e erros.

**Acceptance Scenarios**:

1. **Given** movimentações há 10 e há 100 dias, **When** o Extrato é aberto sem filtro,
   **Then** apenas a de 10 dias aparece e o período exibido vai de 90 dias atrás até hoje
   (datas no formato dd/mm/aaaa).
2. **Given** depósito, compra, resgate e reinvestimento, **When** o Extrato é exibido, **Then**
   cada linha mostra o tipo em português (Depósito, Compra, Resgate, Reinvestimento), data e hora
   em horário de Brasília (dd/mm/aaaa HH:mm), valor em reais e, para compra, resgate e
   reinvestimento, a quantidade de BTC e a cotação usada; o depósito não mostra BTC nem cotação.
3. **Given** o Extrato exibido, **When** há mais de uma movimentação, **Then** a ordem é da mais
   recente para a mais antiga.
4. **Given** o cliente informa apenas a data inicial de 30 dias atrás, **When** aplica o filtro,
   **Then** o período exibido vai dessa data até hoje e a lista corresponde a ele.
5. **Given** o cliente informa apenas a data final, **When** aplica o filtro, **Then** o período
   exibido são os 90 dias que terminam nessa data (FR-034 da 001).
6. **Given** data inicial posterior à final ou intervalo maior que 366 dias, **When** o cliente
   aplica o filtro, **Then** a mensagem de intervalo inválido devolvida pela API aparece junto ao
   filtro e a lista anterior permanece visível com seu período (FR-035 da 001).
7. **Given** uma data digitada em formato inválido (ex.: "31/02/2026" ou "2026-10-01"), **When**
   o cliente tenta aplicar o filtro, **Then** a mensagem de formato aparece junto ao campo e a
   consulta não é enviada.
8. **Given** um período sem movimentações, **When** o Extrato é consultado, **Then** mostra a
   mensagem de lista vazia e o período consultado.

---

### User Story 9 - Mercado: cotação, histórico e volume (Priority: P3)

O cliente vê a cotação atual (compra e venda, com horário), o gráfico das últimas 24 horas com
pontos a cada 10 minutos e o volume do dia (BTC comprado e vendido por todos os clientes, com a
data de referência). O gráfico permite ver o valor e o horário de cada ponto por mouse, toque e
teclado, não inventa pontos e tem alternativa acessível.

**Why this priority**: apoio à decisão; não é essencial ao ciclo de investimento.

**Independent Test**: abrir a tela Mercado com histórico conhecido (inclusive um intervalo sem
registro) e verificar cotação, séries, lacunas, leitura de pontos por mouse, toque e teclado,
alternativa acessível e volume do dia com a data.

**Acceptance Scenarios**:

1. **Given** a cotação disponível, **When** a tela Mercado é aberta, **Then** mostra cotação de
   compra, cotação de venda e o horário da cotação em horário de Brasília, com botão para
   atualizar na hora.
2. **Given** 144 pontos nas últimas 24 horas, **When** o gráfico é exibido, **Then** mostra as
   séries de compra e de venda, com eixo de tempo em horário de Brasília, e cada ponto pode ser
   lido (valor de compra, valor de venda e horário) por mouse, toque e teclado.
3. **Given** uma janela de 40 minutos sem registro, **When** o gráfico é exibido, **Then** a
   janela aparece como lacuna nas duas séries, sem interpolação nem ponto inventado.
4. **Given** o gráfico exibido com 140 pontos e uma lacuna de 40 minutos, **When** o cliente
   aciona "ver como tabela" (por mouse, toque ou teclado), **Then** vê uma tabela com 140 linhas
   (horário, compra e venda), a lacuna sinalizada entre os pontos vizinhos, e pode voltar ao
   gráfico pelo mesmo controle.
5. **Given** nenhum ponto nas últimas 24 horas, **When** a tela é aberta, **Then** mostra a
   mensagem de que não há registros no período, em vez de um gráfico vazio.
6. **Given** compras e vendas no dia, **When** a tela é aberta, **Then** o volume mostra BTC
   comprado e BTC vendido com 8 casas e a data de referência em dd/mm/aaaa; sem operações no dia,
   mostra 0,00000000 BTC em ambos.
7. **Given** a cotação indisponível, **When** a tela é aberta, **Then** o bloco de cotação mostra
   o aviso com opção de tentar de novo enquanto gráfico e volume carregam de forma independente.

---

### Edge Cases

- **Entrada de valor com ponto como decimal** (ex.: "1234.56"): o ponto é separador de milhar no
  formato brasileiro e só é aceito seguido de exatamente 3 dígitos; "1234.56" e "1.23" são
  recusados com mensagem de formato, nunca reinterpretados (FR-020). Ao sair do campo com valor
  válido, a interface o reformata para o padrão brasileiro antes da confirmação (FR-056).
- **Valor com 3 ou mais casas decimais** (ex.: "10,005"): recusado junto ao campo, sem
  arredondar nem truncar (FR-041 da 001).
- **Valores grandes** (sem limite superior de depósito): exibidos com separadores de milhar,
  sem notação científica e sem perda de precisão.
- **Quantidades de BTC com zeros à direita** (ex.: 0,00100000): sempre exibidas com as 8 casas.
- **Variação exatamente zero**: exibida como "0,00%" com texto "estável", sem sinal negativo.
- **Nome com exatamente 120 caracteres e senha com exatamente 128**: aceitos pela validação de
  formato; 121 e 129 recusados junto ao campo.
- **E-mail com maiúsculas**: enviado como digitado; a unicidade sem distinção de caixa é decisão
  da API (FR-002 da 001).
- **Cotação muda entre prévia e confirmação**: o resultado oficial pode diferir da estimativa; a
  interface exibe o resultado oficial como sucesso e nunca o valor estimado.
- **Atualização automática da cotação falha**: a última cotação permanece visível, marcada como
  desatualizada com seu horário; prévia e confirmação de compra e venda ficam indisponíveis até
  uma nova cotação válida.
- **Sessão expira durante a prévia** (antes de confirmar): no instante da expiração a prévia é
  fechada e o cliente vê o aviso e o Login, mesmo sem ter clicado em nada; após entrar, volta à
  tela de Compra ou Venda vazia; o valor digitado não é reenviado nem preenchido
  automaticamente.
- **Sessão expira após confirmar, sem resposta**: nenhum reenvio; orientação para conferir saldo
  e extrato após o novo login.
- **Resposta de operação chega depois de o cliente mudar de tela**: o saldo do cabeçalho reflete
  o novo valor na próxima exibição; a operação não é repetida.
- **"Sair" em uma aba com outra aba aberta**: na próxima interação, a outra aba detecta a
  ausência de sessão, não exibe dados do cliente e leva ao Login.
- **Botão "voltar" do navegador após "Sair"**: nenhuma tela autenticada é exibida com dados;
  o cliente permanece no Login.
- **Troca de usuário no mesmo navegador**: após "Sair" e novo login com outra conta, nenhum
  dado da conta anterior aparece em nenhum bloco, cabeçalho ou lista.
- **Dispositivo em outro fuso horário**: datas e horas continuam em horário de Brasília.
- **Dashboard com exatamente 5 ou menos movimentações**: todas aparecem e o atalho para o
  Extrato continua presente.
- **Filtro de extrato com data final futura**: enviado à API; a interface exibe o período que
  efetivamente consultou e o resultado devolvido.
- **Gráfico com um único ponto**: exibe o ponto e a tabela de uma linha em "ver como tabela";
  nunca um gráfico em branco sem explicação.
- **Limite de tentativas em operações que não são login**: a mensagem pede para aguardar e
  oferece tentar de novo; a operação não é reenviada automaticamente.
- **Erro interno do servidor ou rede indisponível em qualquer tela**: mensagem genérica sem
  detalhes técnicos, com opção de tentar de novo; nenhuma tela fica em branco ou "quebrada".
- **Saldo zero na tela de Compra**: a tela exibe o saldo R$ 0,00 e um atalho para o Depósito; a
  recusa por saldo insuficiente continua sendo decisão da API.
- **Zoom do navegador em 200 %**: conteúdo continua legível e operável sem rolagem horizontal
  nas larguras suportadas.

## Requirements *(mandatory)*

### Functional Requirements

**Acesso, sessão e proteção de telas**

- **FR-001**: A interface MUST oferecer Cadastro com nome, e-mail, senha e confirmação de senha,
  e Login com e-mail e senha, acessíveis a visitantes; todas as demais telas MUST exigir sessão
  ativa.
- **FR-002**: A interface MUST validar o formato dos campos de Cadastro imediatamente no próprio
  campo: nome não vazio com até 120 caracteres; e-mail em formato válido; senha de 8 a 128
  caracteres; confirmação igual à senha. O envio MUST ser bloqueado enquanto houver erro de
  formato. Essa validação MUST NOT substituir a da API: a decisão final sobre os dados é da API,
  e erros de campo devolvidos por ela MUST aparecer junto ao campo indicado.
- **FR-003**: Em e-mail já cadastrado, a interface MUST exibir mensagem específica com atalho para
  o Login.
- **FR-004**: Após cadastro bem-sucedido, a interface MUST iniciar a sessão automaticamente e
  exibir o Dashboard, sem exigir login manual.
- **FR-005**: Em credenciais inválidas no Login, a interface MUST exibir uma única mensagem
  genérica, idêntica para e-mail inexistente e senha incorreta, sem destacar campo.
- **FR-006**: Quando a API recusar por excesso de tentativas, a interface MUST exibir mensagem
  pedindo para aguardar antes de tentar novamente, em qualquer tela.
- **FR-007**: Um botão "Sair" MUST estar disponível em todas as telas autenticadas. Ao acioná-lo,
  a interface MUST encerrar a sessão no dispositivo, remover todos os dados do cliente
  (sessão, dados pessoais, saldo, investimentos, movimentações e quaisquer cópias temporárias) e
  exibir o Login.
- **FR-008**: A interface MUST detectar a expiração da sessão (validade de 1 hora informada no
  login, sem renovação) tanto pelo prazo conhecido quanto por uma recusa de acesso da API,
  avisar que a sessão expirou, levar ao Login e, após novo login bem-sucedido, retornar à tela em
  que o cliente estava. A interrupção pelo prazo conhecido MUST ocorrer no instante da
  expiração, sem depender de ação do cliente, inclusive com uma prévia de compra ou venda na
  tela: a prévia é fechada e, após o novo login, a tela de Compra ou Venda é exibida vazia.
- **FR-009**: Ao abrir uma tela protegida sem sessão, a interface MUST levar ao Login e, após
  login bem-sucedido, exibir a tela originalmente pedida.
- **FR-010**: A interface MUST NOT reenviar automaticamente nenhuma operação financeira (depósito,
  compra, venda) em razão de expiração de sessão, novo login, falha de rede ou tempo esgotado.
- **FR-011**: O destino preservado para após o login MUST ser apenas a tela pretendida; valores
  digitados e não enviados MUST ser descartados.

**Navegação e cabeçalho**

- **FR-012**: Todas as telas autenticadas MUST ter um menu principal com acesso a Dashboard,
  Depósito, Compra, Venda, Posição, Extrato e Mercado, e um cabeçalho com o saldo disponível em
  reais e o botão "Sair" sempre visíveis.
- **FR-013**: O saldo do cabeçalho MUST ser atualizado com o valor devolvido pela API após cada
  depósito, compra e venda, sem nova consulta, e MUST ser reconsultado ao navegar entre telas.
- **FR-014**: Se o saldo não puder ser consultado, o cabeçalho MUST indicar isso, exibir o último
  valor conhecido (se houver) marcado como desatualizado e oferecer tentar de novo; MUST NOT
  apresentar valor desatualizado como atual.

**Dashboard**

- **FR-015**: O Dashboard MUST exibir quatro blocos independentes: resumo da carteira, gráfico da
  cotação nas últimas 24 horas (compra e venda), volume do dia e últimas movimentações. Cada
  bloco MUST carregar, falhar e se recuperar de forma independente, com estados de carregamento,
  vazio e erro próprios e opção de tentar de novo que recarrega somente aquele bloco.
- **FR-016**: O resumo da carteira MUST exibir: saldo disponível (como devolvido pela API); total
  investido = soma dos valores investidos dos investimentos ativos; valor bruto atual = soma dos
  valores brutos atuais devolvidos; resultado em reais = valor bruto atual − total investido;
  variação total em % = (valor bruto atual ÷ total investido − 1) × 100, arredondada sempre
  para baixo (em direção a −∞) em 2 casas: +1,239% → +1,23% e −1,239% → −1,24%, de modo que o
  valor exibido nunca seja mais favorável que o real. Somas e diferenças MUST ser exatas ao
  centavo; a variação percentual é uma derivação de apresentação e MUST ser identificada como
  derivada da posição atual (o termo "estimativa" fica reservado às prévias, FR-025/FR-036). Os
  totais e a variação MUST ser recalculados a cada atualização da cotação (FR-048).
- **FR-017**: Sem investimentos ativos, o resumo MUST exibir apenas o saldo e um convite para
  comprar com atalho para a Compra.
- **FR-018**: Com a cotação indisponível, o resumo MUST manter o saldo visível e exibir, no lugar
  dos totais de investimento, o aviso de cotação indisponível com opção de tentar de novo; o
  gráfico MUST exibir o mesmo aviso; volume e movimentações MUST continuar funcionando.
  O resumo da carteira depende de duas consultas (saldo e posição) que MUST falhar e se
  recuperar de forma independente: a parte que carregou permanece visível, a parte que falhou
  exibe o aviso correspondente com "tentar de novo", e esse "tentar de novo" MUST recarregar
  somente a consulta que falhou.
  Com a cotação **desatualizada** (última atualização falhou, FR-049), os totais de investimento
  MUST continuar visíveis com os valores da última posição devolvida pela API, acompanhados do
  horário dessa posição e da mesma marca "desatualizada" da cotação; MUST NOT ser substituídos
  por aviso nem recalculados localmente.
- **FR-019**: O bloco de últimas movimentações MUST exibir as 5 mais recentes dos últimos 90
  dias, da mais recente para a mais antiga, com atalho para o Extrato; vazio, MUST exibir
  mensagem e atalho para o Depósito.

**Depósito**

- **FR-020**: A tela de Depósito MUST ter um campo de valor em reais no formato brasileiro (ex.:
  1.234,56) que aceite apenas valores maiores que zero com no máximo 2 casas decimais, sem
  arredondar nem truncar o que o cliente digitou (FR-041 da 001); erros de formato MUST aparecer
  junto ao campo e impedir o envio. O ponto MUST ser aceito apenas como separador de milhar,
  seguido de exatamente 3 dígitos (ex.: 1.234); a vírgula é o único separador decimal; entradas
  como "1234.56" ou "1.23" MUST ser recusadas com mensagem de formato, nunca reinterpretadas.
- **FR-021**: Após depósito bem-sucedido, a tela MUST exibir o valor depositado, o novo saldo
  devolvido pela API e o aviso de que um e-mail de confirmação será enviado.
- **FR-022**: A tela de Depósito MUST informar de forma visível que o depósito é simulado e não
  envolve transferência real.

**Compra**

- **FR-023**: A tela de Compra MUST exibir o saldo disponível e a cotação de venda atual com o
  horário da cotação em horário de Brasília.
- **FR-024**: A tela de Compra MUST aceitar o valor em reais com as mesmas regras de FR-020.
- **FR-025**: Antes de confirmar, a tela MUST exibir uma prévia com: valor informado, cotação de
  venda usada na prévia (com horário) e quantidade estimada de BTC = valor ÷ cotação de venda,
  truncada em 8 casas; e o aviso de que a compra usa a cotação do momento da confirmação e o
  resultado pode diferir levemente. A estimativa MUST ser identificada como não vinculante e
  MUST ser recalculada a cada atualização da cotação enquanto a prévia estiver na tela (FR-048).
- **FR-026**: Após confirmar, a tela MUST exibir exclusivamente o resultado oficial devolvido pela
  API: valor investido, BTC comprado, cotação usada, data e hora e novo saldo. Nenhum valor
  calculado localmente MUST ser exibido como resultado.
- **FR-027**: A tela de Compra MUST exibir mensagens específicas para: saldo insuficiente, valor
  inválido, valor que resulta em menos de 1 satoshi e cotação indisponível.

**Posição**

- **FR-028**: A tela de Posição MUST listar os investimentos ativos na ordem de liquidação
  devolvida pela API (mais antigo primeiro), exibindo por investimento: data de compra, valor
  investido, quantidade de BTC, cotação do BTC na compra, percentual de variação e valor bruto
  atual, exatamente como devolvidos pela API.
- **FR-029**: A variação MUST ser indicada por sinal e por texto equivalente (positiva, negativa ou
  estável), além de qualquer uso de cor.
- **FR-030**: O rodapé MUST exibir total investido, valor bruto atual e resultado (valor bruto
  atual − total investido), somados com exatidão ao centavo.
- **FR-031**: A tela MUST exibir uma explicação curta de por que a variação tende a ser negativa
  logo após a compra (spread entre cotação de venda e de compra, FR-025 da 001).
- **FR-032**: Sem investimentos ativos, a tela MUST exibir mensagem de lista vazia e atalho para a
  Compra.
- **FR-033**: A posição MUST ser reconsultada a cada atualização de cotação (automática ou manual),
  e os valores exibidos MUST ser sempre os devolvidos pela API, com o horário da cotação visível.

**Venda (resgate)**

- **FR-034**: A tela de Venda MUST exibir o valor disponível para resgate (soma dos valores brutos
  atuais dos investimentos ativos devolvidos pela API) e a cotação de compra atual com horário;
  o valor disponível MUST ser reconsultado a cada atualização da cotação (FR-048).
  Com a cotação desatualizada, o valor disponível MUST permanecer visível com o horário da última
  posição devolvida e a marca "desatualizado"; prévia e confirmação seguem indisponíveis (FR-050).
- **FR-035**: A tela de Venda MUST aceitar o valor em reais com as mesmas regras de FR-020.
- **FR-036**: Antes de confirmar, a tela MUST exibir uma prévia com: valor solicitado, cotação de
  compra usada na prévia (com horário) e quantidade estimada de BTC a vender = valor ÷ cotação de
  compra, arredondada para cima em 8 casas; e o aviso de que a venda usa a cotação do momento da
  confirmação. A estimativa MUST ser identificada como não vinculante e MUST ser recalculada a
  cada atualização da cotação enquanto a prévia estiver na tela (FR-048).
- **FR-037**: A tela MUST explicar, em linguagem simples, que os investimentos são vendidos do mais
  antigo para o mais recente; que um investimento vendido só em parte é encerrado e o restante é
  reinvestido com a cotação original; e que as duas operações aparecem no extrato. A interface
  MUST NOT simular quais investimentos serão afetados.
- **FR-038**: Após confirmar, a tela MUST exibir exclusivamente o resultado oficial devolvido pela
  API: valor resgatado, BTC vendido, cotação usada, data e hora, novo saldo e, quando houver,
  o reinvestimento gerado com quantidade de BTC e cotação original.
- **FR-039**: A tela de Venda MUST exibir mensagens específicas para: valor acima do disponível,
  valor inválido, cotação indisponível e cliente sem investimentos (neste caso com atalho para a
  Compra e formulário indisponível).

**Extrato**

- **FR-040**: O Extrato MUST exibir, por padrão, as movimentações dos últimos 90 dias e MUST
  exibir sempre o período efetivamente consultado (datas inicial e final em dd/mm/aaaa).
- **FR-041**: O Extrato MUST oferecer filtro opcional por data inicial e/ou final, com as regras
  de FR-034 e FR-035 da 001 (datas independentes e inclusivas; intervalo máximo de 366 dias). A
  interface MUST validar apenas o formato das datas; a validade do intervalo é decisão da API, e
  seu erro MUST aparecer junto ao filtro, mantendo visível a lista anterior.
- **FR-042**: Cada movimentação MUST exibir: tipo em português (Depósito, Compra, Resgate,
  Reinvestimento), data e hora em horário de Brasília, valor em reais e, quando aplicável,
  quantidade de BTC e cotação usada.
- **FR-043**: As movimentações MUST ser exibidas da mais recente para a mais antiga.
- **FR-044**: Sem movimentações no período, o Extrato MUST exibir mensagem de lista vazia e o
  período consultado.

**Mercado**

- **FR-045**: A tela Mercado MUST exibir a cotação atual (compra e venda, com horário), o gráfico
  das últimas 24 horas com pontos a cada 10 minutos e o volume do dia (BTC comprado e vendido por
  todos os clientes, com a data de referência).
- **FR-046**: Todo gráfico de cotação (Mercado e Dashboard) MUST exibir as séries de compra e de
  venda, MUST permitir ler valor e horário de cada ponto por mouse, toque e teclado, e MUST NOT
  inventar pontos: períodos sem registro MUST aparecer como lacunas, sem interpolação.
- **FR-047**: Todo gráfico de cotação (Mercado e Dashboard) MUST ter como alternativa acessível
  uma tabela completa com um ponto por linha (horário em horário de Brasília, cotação de compra e
  cotação de venda), com as lacunas de registro sinalizadas, acessível por um controle "ver como
  tabela" junto ao gráfico, operável por teclado e anunciado por leitores de tela; a tabela MUST
  conter exatamente os mesmos pontos do gráfico. Sem pontos no período, a tela MUST exibir
  mensagem explícita em vez de gráfico vazio.

**Cotação (regras transversais)**

- **FR-048**: Em todas as telas que exibem cotação (Dashboard, Compra, Venda, Posição, Mercado),
  a interface MUST atualizá-la automaticamente a cada 60 segundos enquanto a tela estiver aberta,
  exibir o horário da cotação e oferecer um botão para atualizar na hora. A cada atualização
  (automática ou manual), todos os valores derivados da cotação já exibidos na tela MUST ser
  recalculados na hora: a prévia de compra ou venda (quantidade estimada), o valor disponível
  para resgate, os totais e a variação do resumo do Dashboard e os valores da Posição (estes por
  reconsulta à API). Nenhum valor derivado MUST permanecer congelado com cotação anterior; o
  horário da cotação usada MUST ser exibido ao lado.
- **FR-049**: Se uma atualização falhar, a última cotação MUST permanecer visível, marcada como
  desatualizada, com seu horário.
- **FR-050**: Sem cotação válida (nenhuma obtida, ou a última marcada como desatualizada), a prévia
  e a confirmação de compra e de venda MUST ficar indisponíveis, com mensagem e opção de tentar
  de novo; ao obter cotação válida, MUST voltar a ficar disponíveis.

**Operações financeiras (regras transversais)**

- **FR-051**: Em depósito, compra e venda, o botão de confirmar MUST ficar bloqueado desde o
  acionamento até a chegada da resposta ou a detecção de falha; cliques repetidos MUST NOT gerar
  mais de uma operação.
- **FR-052**: Se a resposta de uma operação financeira não chegar (falha de rede, tempo
  esgotado), a interface MUST NOT reenviar a operação e MUST orientar o cliente a conferir saldo e
  extrato antes de tentar de novo.
- **FR-053**: Operações recusadas MUST NOT alterar o saldo exibido nem qualquer dado exibido; a
  mensagem de erro MUST ser específica ao tipo de recusa.

**Formatação e precisão**

- **FR-054**: Valores em reais MUST ser exibidos no formato brasileiro com 2 casas (R$ 1.234,56);
  quantidades de BTC com 8 casas e sufixo BTC (0,00100000 BTC); percentuais com sinal e 2 casas
  (+10,00%, −1,00%, 0,00%); datas e horas como dd/mm/aaaa HH:mm em horário de Brasília,
  independentemente do fuso do dispositivo.
- **FR-055**: Valores exibidos MUST ser exatamente os devolvidos pela API, sem reformatação que
  altere o valor; somas, diferenças e estimativas de apresentação MUST ser calculadas sem perda
  de precisão e seguir as regras de arredondamento da 001 (compra: truncar em 8 casas; venda:
  arredondar para cima em 8 casas; reais: 2 casas; percentual total: arredondar para baixo,
  em direção a −∞, em 2 casas).
- **FR-056**: A entrada de valores em reais MUST ser inequívoca: o cliente MUST ver o valor em
  formato brasileiro antes de confirmar e o valor enviado MUST ser exatamente o exibido.

**Erros e estados**

- **FR-057**: Cada tipo de erro previsível da API (FR-038 da 001: dados de cadastro inválidos,
  e-mail já cadastrado, credenciais inválidas, não autenticado, valor inválido, saldo
  insuficiente, resgate acima do disponível, intervalo de datas inválido, cotação indisponível)
  e o excesso de tentativas MUST ter mensagem própria em português, sem detalhes técnicos. Erros
  de campo MUST aparecer junto ao campo. Servidor ou rede indisponível MUST produzir mensagem
  genérica com opção de tentar de novo.
- **FR-058**: Toda tela e todo bloco independente MUST ter estados de carregamento, vazio e erro
  explícitos; nenhuma tela MUST ficar em branco ou sem mensagem diante de falha.
- **FR-059**: Mensagens de erro MUST NOT expor detalhes internos da API, do transporte ou da
  sessão (inclusive a credencial de acesso).

**Privacidade de dados no dispositivo**

- **FR-060**: Ao sair ou trocar de usuário no mesmo navegador, nenhum dado do cliente anterior
  MUST permanecer visível ou acessível, inclusive via "voltar" do navegador ou outras abas
  abertas (que MUST detectar a ausência de sessão na próxima interação).
- **FR-061**: A senha MUST NOT ser guardada no dispositivo em nenhuma forma; a credencial de
  acesso MUST NOT aparecer em endereços, registros ou mensagens exibidas.

**Acessibilidade, responsividade e idioma**

- **FR-062**: A interface MUST atender WCAG 2.2 nível AA em todas as telas: navegação completa por
  teclado, foco visível, rótulos em todos os campos, mensagens de erro anunciadas por leitores de
  tela, informação nunca transmitida apenas por cor.
- **FR-063**: Todas as telas MUST ser utilizáveis de 360 px de largura até resoluções de desktop,
  sem rolagem horizontal, mantendo saldo e "Sair" visíveis.
- **FR-064**: A interface MUST estar integralmente em português do Brasil.

### Key Entities

Entidades de apresentação da interface (as entidades de negócio são as da 001):

- **Sessão do cliente**: estado de acesso no dispositivo; prazo de validade informado no login;
  destino pretendido para retorno após login. Removida por completo ao sair.
- **Cotação exibida**: cotação de compra, cotação de venda, horário da cotação e estado (atual,
  desatualizada, indisponível); governa a disponibilidade de prévia e confirmação.
- **Resumo da carteira**: derivação de apresentação a partir do saldo e da posição devolvidos:
  total investido, valor bruto atual, resultado e variação total.
- **Prévia de operação**: estimativa não vinculante de compra ou venda: valor, cotação usada na
  prévia com horário e quantidade estimada de BTC com a regra de arredondamento aplicável.
- **Resultado de operação**: dados oficiais devolvidos pela API após depósito, compra ou venda,
  exibidos sem alteração; inclui o reinvestimento gerado quando houver.
- **Movimentação exibida**: item de extrato com tipo em português, data e hora em horário de
  Brasília, valor em reais e, quando aplicável, quantidade de BTC e cotação.
- **Ponto do gráfico**: horário, cotação de compra e cotação de venda de um intervalo de 10
  minutos registrado; ausência de ponto representa lacuna.
- **Volume do dia**: BTC comprado e BTC vendido no dia de referência, com a data.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Um novo cliente se cadastra, chega ao Dashboard e conclui o primeiro depósito em
  menos de 2 minutos.
- **SC-002**: Um cliente com saldo conclui uma compra em até 30 segundos a partir do Dashboard.
- **SC-003**: Em 100% dos cenários de teste, os valores exibidos após depósito, compra e venda
  (saldo, valor, BTC, cotação, data e hora, reinvestimento) são idênticos aos devolvidos pela
  API, ao centavo e ao satoshi.
- **SC-004**: 0 operações duplicadas em testes de clique repetido, reenvio de formulário, perda de
  conexão e expiração de sessão durante operações financeiras.
- **SC-005**: 100% dos tipos de erro previsíveis da API (FR-038 da 001) e o excesso de tentativas
  exibem mensagem específica em português, sem detalhes técnicos.
- **SC-006**: 100% das 9 telas são utilizáveis em 360 px de largura sem rolagem horizontal.
- **SC-007**: 0 violações WCAG 2.2 AA em auditoria automatizada e verificação manual de teclado e
  leitor de tela nas 9 telas.
- **SC-008**: Dashboard, Depósito, Compra e Venda exibem conteúdo útil (cabeçalho com saldo e
  primeiro bloco ou formulário) em até 2 segundos em conexão móvel comum.
- **SC-009**: Após "Sair", 0 dados do cliente anterior acessíveis no dispositivo, verificado por
  inspeção do armazenamento do navegador, "voltar" e segunda aba.
- **SC-010**: Em qualquer tela que exibe cotação, com a API disponível, ocorrem ao menos 9
  atualizações automáticas da cotação em 10 minutos de tela aberta, e o horário exibido
  corresponde ao da cotação devolvida.
- **SC-011**: Em 100% dos cenários de teste, as estimativas de prévia seguem exatamente a regra de
  arredondamento aplicável (compra truncada e venda arredondada para cima, em 8 casas) e a
  variação total do Dashboard é arredondada para baixo (em direção a −∞) em 2 casas, inclusive
  quando negativa.

## Assumptions

- A API da feature 001 está disponível conforme seus contratos e não será alterada por esta
  feature; a interface simulada usada em testes respeita esses contratos.
- A validade da sessão (1 hora, sem renovação) é informada pela API no login; a interface usa
  esse prazo e também qualquer recusa de acesso da API para detectar a expiração.
- "Cotação válida" para fins de prévia e confirmação é a última cotação obtida com sucesso cuja
  atualização mais recente não falhou; uma cotação marcada como desatualizada não é válida.
- Os limites de 120 caracteres para nome e 128 para senha são regras de formato da interface
  para feedback imediato; a API valida ao menos nome não vazio, e-mail válido e senha com no mínimo
  8 caracteres (FR-003 da 001), e sua decisão prevalece.
- Na Compra, a API devolve o mesmo tipo de recusa para valor malformado e para valor que resulta
  em menos de 1 satoshi. Como a interface já garante o formato antes de enviar, uma recusa de
  valor inválido vinda da API para um valor de formato válido é apresentada como "valor pequeno
  demais para comprar ao menos 1 satoshi".
- Na Venda, "cliente sem investimentos" é identificado pela posição vazia devolvida pela API
  (valor disponível R$ 0,00); a API, por sua vez, recusa qualquer resgate nesse caso como valor
  acima do disponível.
- As últimas 5 movimentações do Dashboard são derivadas do extrato padrão (90 dias) devolvido
  pela API, que não é paginado (FR-034 da 001).
- A ordem "mais recentes primeiro" do Extrato e do Dashboard é uma derivação de apresentação sobre
  a ordem cronológica devolvida pela API (FR-033 da 001).
- Instantes devolvidos pela API são convertidos apenas para exibição em horário de Brasília; a
  interface não altera datas enviadas nos filtros do extrato além de aceitá-las em dd/mm/aaaa.
- Gráfico e volume do dia são atualizados ao abrir a tela e ao acionar o botão de atualizar; a
  atualização automática a cada 60 segundos aplica-se à cotação atual e a todos os valores
  derivados dela já exibidos (prévia, valor disponível para resgate, resumo do Dashboard e
  posição).
- "Conexão móvel comum" para SC-008 é uma conexão móvel 4G típica; "conteúdo útil" é o cabeçalho
  com saldo mais o primeiro bloco ou formulário da tela.
- Não há valor mínimo além de R$ 0,01 nem limite superior de depósito (FR-041 da 001 e
  Assumptions da 001).

## Dependencies

**Capacidades da API da feature 001 das quais esta interface depende (já oferecidas)**

- Cadastro, login com validade informada, saldo, cotação atual com horário, histórico de 24 h
  com pontos de 10 min (lacunas omitidas), volume do dia com data, compra e venda com resultado
  oficial (inclusive novo saldo e reinvestimento gerado), posição com quantidade de BTC e cotação
  de referência, extrato com filtros de data e tipos de erro distintos (FR-038 da 001), recusa
  por excesso de tentativas com orientação de espera.

**Dependências em aberto (a API não oferece; a interface adota o comportamento indicado, sem
inventar regra)**

- **Encerramento de sessão no servidor**: a API não tem operação de logout (Assumptions da
  001). "Sair" encerra a sessão apenas no dispositivo, removendo a credencial e todos os dados;
  a credencial permanece válida no servidor até expirar. Risco aceito nesta feature.
- **Reenvio seguro de operação financeira**: a API não oferece mecanismo para repetir uma
  operação sem risco de duplicação. Por isso a interface nunca reenvia (FR-010, FR-052) e orienta
  a conferir saldo e extrato.
- **Erro distinto para "menos de 1 satoshi"**: a API devolve o mesmo tipo de recusa de valor
  inválido para formato e para quantidade abaixo de 1 satoshi; a interface distingue pela
  validação de formato prévia (ver Assumptions).
- **Erro distinto para "sem investimentos" na venda**: a API recusa como valor acima do
  disponível; a interface identifica a situação pela posição vazia (ver Assumptions).
- **Consulta das "últimas N movimentações"**: não existe; derivada do extrato padrão de 90 dias.
- **Histórico de posição/patrimônio**: não existe; o gráfico de evolução do patrimônio está fora
  de escopo.

## Out of Scope

Recuperação de senha, verificação de e-mail, edição de perfil, saque para conta bancária,
notificações push ou no navegador, gráfico de evolução do patrimônio, exportação do extrato,
filtro do extrato por tipo, modo escuro, múltiplos idiomas, aplicativo nativo, perfil
administrativo, e qualquer alteração na API da feature 001 (inclusive expurgo de dados e registro
periódico de cotação, que são responsabilidades do backend).
