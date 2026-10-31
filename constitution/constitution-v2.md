<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.1.0
Bump rationale: MINOR — expansão de escopo (produto passa a ter duas aplicações: API e
cliente web) e expansão material de orientação (aplicação dos Princípios I–IV ao cliente
web; cinco novos itens em Engineering Standards). Nenhum princípio foi removido ou
redefinido; todas as regras vigentes em 1.0.0 permanecem válidas e inalteradas para a
API. Retrocompatível com os artefatos da feature 001.

Modified principles (título mantido; orientação expandida):
- I. Arquitetura em Camadas → I. Arquitetura em Camadas
  (adicionada subseção "Aplicação ao cliente web": acesso à API atrás de contratos
  próprios do cliente; telas sem conhecimento de transporte)
- II. Lógica de Negócio Isolada → II. Lógica de Negócio Isolada
  (adicionada subseção "Aplicação ao cliente web": API como única fonte de verdade;
  derivações de apresentação permitidas; resultado exibido = resultado da API)
- III. Erro como Valor → III. Erro como Valor
  (adicionada subseção "Aplicação ao cliente web": falhas de API e rede convertidas em
  resultados explícitos na fronteira do cliente; nenhuma tela falha sem mensagem)
- IV. Desenvolvimento Guiado por Testes → IV. Desenvolvimento Guiado por Testes
  (adicionada subseção "Aplicação ao cliente web": testes de telas/fluxos contra API
  simulada que respeite os contratos da feature 001; testes unitários de derivações)
- V. Simplicidade — sem alteração.
- VI. Agnosticismo Tecnológico — sem alteração de regra; esclarecido que também nenhuma
  tecnologia de frontend pode ser imposta pela Constitution.

Added sections:
- Preâmbulo: parágrafo "Escopo e aplicabilidade" (duas aplicações; Princípios I–VI valem
  para ambas; "Semântica HTTP" continua valendo só para a API).
- Engineering Standards: Acessibilidade; Segurança no Cliente; Integridade Financeira na
  Interface; Localização; Responsividade.

Removed sections: nenhuma.

Impacto nos artefatos da feature 001 (001-bitcoin-investment-api): NENHUM.
- spec.md — sem impacto: a Spec descreve a API e não é afetada pelas novas regras do
  cliente web. As regras de arredondamento referenciadas pela nova norma "Integridade
  Financeira na Interface" já estão definidas nela (reais com 2 casas, BTC com 8 casas,
  direção de arredondamento única e determinística).
- plan.md — sem impacto: o "Constitution Check" da feature 001 continua PASS; os
  Princípios I–VI não mudaram para a API. Nenhuma re-verificação é exigida.
- tasks.md — sem impacto: nenhuma tarefa nova ou alterada decorre desta emenda.
- contracts/http-api.md e contracts/jobs.md — sem impacto: a nova norma de TDD do cliente
  web passa a referenciá-los como contratos que a API simulada MUST respeitar, sem
  alterá-los.
- data-model.md, research.md, quickstart.md, checklists/requirements.md — sem impacto.

Templates checked (somente leitura; nenhuma alteração realizada por este comando):
- ⚠ .specify/templates/plan-template.md — "Constitution Check" de features do cliente web
  deve avaliar os Princípios I–IV nas suas subseções "Aplicação ao cliente web" e os
  cinco novos Engineering Standards ao executar /speckit-plan.
- ✅ .specify/templates/spec-template.md — sem conflito.
- ⚠ .specify/templates/tasks-template.md — marca testes como "OPTIONAL"; pelo Princípio IV
  (inclusive no cliente web), tarefas de teste são obrigatórias e MUST ser geradas ao
  executar /speckit-tasks.

Follow-up TODOs: nenhum.
-->

# Investimento em Bitcoins Constitution

Produto de investimento em bitcoins composto por duas aplicações: a **API de investimento
em bitcoins** (cadastro de usuário com nome, e-mail e senha; autenticação por login com
emissão de token JWT; operações financeiras) e um **cliente web** que a consome. Este
documento define exclusivamente princípios permanentes de engenharia e arquitetura;
decisões de tecnologia e implementação pertencem ao Plan.

**Escopo e aplicabilidade**: os Princípios I–VI aplicam-se às duas aplicações. Quando um
princípio possui uma subseção "Aplicação ao cliente web", ela especifica como o princípio
se concretiza no cliente, sem substituir nem enfraquecer as regras gerais. Em Engineering
Standards, o item "Semântica HTTP" aplica-se somente à API; os itens "Acessibilidade",
"Segurança no Cliente", "Integridade Financeira na Interface", "Localização" e
"Responsividade" aplicam-se somente ao cliente web; os demais aplicam-se a ambas.

As palavras-chave MUST, MUST NOT, SHOULD, SHOULD NOT e MAY devem ser interpretadas conforme
a RFC 2119.

## Core Principles

### I. Arquitetura em Camadas

- A aplicação MUST ser organizada em camadas com responsabilidades distintas: domínio,
  aplicação (casos de uso), interface (entrada/saída) e infraestrutura.
- As dependências MUST apontar sempre para o domínio. O domínio MUST NOT depender de
  nenhuma outra camada.
- A camada de aplicação MUST depender apenas do domínio e de abstrações (contratos) que
  ela própria define; implementações concretas MUST residir na infraestrutura.
- A composição das dependências (instanciação e ligação entre abstrações e
  implementações) MUST ocorrer exclusivamente na borda da aplicação (ponto de entrada).
- Camadas MUST NOT acessar detalhes internos de camadas não adjacentes, contornando os
  contratos estabelecidos.

**Aplicação ao cliente web**:

- O acesso à API MUST ficar isolado atrás de contratos próprios do cliente (abstrações
  definidas pelo próprio cliente, independentes do mecanismo de transporte).
- Telas e componentes visuais MUST NOT conhecer detalhes de transporte: endereços,
  cabeçalhos, formato de erro da API ou qualquer outro aspecto do protocolo.
- A ligação entre os contratos do cliente e sua implementação concreta de acesso à API
  MUST ocorrer na borda do cliente, conforme a regra geral de composição.

**Rationale**: evita acoplamento entre regras de negócio e detalhes técnicos, permitindo
substituir infraestrutura ou interface sem reescrever o núcleo e mantendo o sistema
testável de forma isolada. No cliente web, permite trocar o transporte ou evoluir a API sem
reescrever telas, e testar telas sem rede.

### II. Lógica de Negócio Isolada

- Toda regra de negócio MUST residir no domínio ou nos casos de uso da aplicação.
- A camada de interface MUST se limitar a receber e validar o formato das entradas,
  delegar a execução aos casos de uso e apresentar os resultados.
- A camada de interface MUST NOT conter decisões de negócio (ex.: cálculo de saldo,
  regras de investimento, políticas de autenticação).
- A infraestrutura MUST NOT conter regras de negócio; ela apenas persiste, transporta ou
  integra dados conforme contratos definidos pela aplicação.
- Regras de negócio MUST ser executáveis e testáveis sem interface e sem infraestrutura
  reais.

**Aplicação ao cliente web**:

- A API é a única fonte de verdade das regras de negócio.
- O cliente MUST NOT reimplementar nem decidir regras de negócio. Exemplos de decisões
  vedadas ao cliente: ordem de liquidação de investimentos, reinvestimento, suficiência de
  saldo, validade de intervalo de datas como decisão final.
- O cliente MAY realizar apenas derivações de apresentação: formatação de valores; somas
  e agregações de valores devolvidos pela API; validação de formato de entrada para
  feedback imediato ao usuário; e estimativas explicitamente identificadas na interface
  como não vinculantes.
- Validações de formato feitas no cliente MUST NOT substituir a validação da API; a
  decisão final sobre qualquer entrada é sempre da API.
- O resultado exibido após uma operação MUST ser o devolvido pela API, nunca um valor
  calculado localmente pelo cliente.

**Rationale**: evita duplicação e divergência de regras espalhadas por controladores,
adaptadores e repositórios, garantindo uma única fonte de verdade para o comportamento do
negócio. No cliente web, impede que regras duplicadas divirjam da API e que o usuário veja
valores que o sistema de registro não reconhece.

### III. Erro como Valor

- Falhas previsíveis (validação, regra de negócio violada, recurso inexistente,
  credenciais inválidas, saldo insuficiente etc.) MUST ser representadas por resultados
  explícitos de sucesso ou erro, retornados como valor.
- Exceções MUST NOT ser usadas para controle de fluxo nem propagadas entre camadas.
- Exceções MUST permanecer restritas às fronteiras com a infraestrutura, onde MUST ser
  capturadas e convertidas em resultados explícitos antes de cruzar para a aplicação.
- Os tipos de erro MUST ser parte do contrato público de cada operação e MUST ser
  tratados explicitamente por quem os consome.
- A camada de interface MUST mapear cada tipo de erro para uma resposta coerente e
  previsível ao cliente, sem expor detalhes internos.

**Aplicação ao cliente web**:

- Falhas da API (respostas de erro) e falhas de rede (indisponibilidade, tempo esgotado,
  perda de conexão) MUST ser convertidas em resultados explícitos na fronteira do cliente
  (a implementação dos contratos de acesso à API), antes de alcançar telas e componentes.
- Toda tela MUST tratar explicitamente os resultados de erro das operações que invoca.
- Nenhuma tela pode falhar sem mensagem ao usuário: toda falha MUST resultar em uma
  mensagem compreensível, sem expor detalhes internos da API ou do transporte.

**Rationale**: evita fluxos de erro ocultos, falhas não tratadas e acoplamento implícito
entre camadas, tornando todos os caminhos de execução visíveis, tipáveis e testáveis. No
cliente web, garante que o usuário nunca fique diante de uma tela quebrada ou silenciosa.

### IV. Desenvolvimento Guiado por Testes

- Todo comportamento novo ou alterado MUST ser especificado por testes automatizados
  escritos antes ou durante sua implementação.
- O desenvolvimento MUST seguir o ciclo Red → Green → Refactor em pequenas iterações.
- Regras de domínio e casos de uso MUST possuir testes unitários independentes de
  infraestrutura.
- Contratos externos da API (endpoints, formatos de requisição/resposta e códigos de
  status) MUST possuir testes de integração ou de contrato.
- Toda correção de defeito MUST ser acompanhada de um teste que reproduza o defeito.
- Código MUST NOT ser integrado à linha principal com testes falhando.

**Aplicação ao cliente web**:

- O comportamento de telas e fluxos MUST ter testes automatizados escritos antes ou
  durante a implementação.
- Esses testes MUST ser executados contra uma API simulada que respeite os contratos da
  feature 001 (`specs/001-bitcoin-investment-api/contracts/`), incluindo formatos de
  resposta, códigos de status e formato de erro; a simulação MUST NOT inventar
  comportamento ausente dos contratos.
- Derivações de apresentação (formatação, somas, agregações, validação de formato,
  estimativas não vinculantes) MUST ter testes unitários independentes de telas e de rede.
- Os caminhos de erro de cada tela (Princípio III) MUST ser cobertos por testes.

**Rationale**: evita regressões, garante que requisitos sejam verificáveis e torna a
refatoração segura e contínua. No cliente web, a API simulada fiel aos contratos permite
testar fluxos completos sem depender de rede ou de ambiente, e detecta divergências de
contrato cedo.

### V. Simplicidade

- Toda funcionalidade MUST ser justificada por um requisito presente na Spec; o que não
  for necessário ao escopo MUST NOT ser implementado (YAGNI).
- Abstrações MUST ser introduzidas apenas quando houver necessidade concreta (ex.:
  isolamento de infraestrutura ou testabilidade), nunca por antecipação especulativa.
- O código SHOULD priorizar legibilidade sobre engenhosidade e baixo acoplamento sobre
  reutilização prematura.
- Qualquer complexidade adicional MUST ser justificada explicitamente no Plan.

**Rationale**: evita sobre-engenharia, custos de manutenção desnecessários e código
difícil de compreender, mantendo o projeto evolutivo e fácil de modificar.

### VI. Agnosticismo Tecnológico

- Esta Constitution MUST NOT impor linguagem, framework, biblioteca, banco de dados,
  arquitetura de interface, padrão de gerenciamento de estado, mecanismo de injeção de
  dependência ou qualquer tecnologia específica. Isso inclui qualquer tecnologia de
  frontend: framework de interface, biblioteca de componentes, ferramenta de build,
  estratégia de renderização ou mecanismo de armazenamento no dispositivo.
- Escolhas tecnológicas MUST ser feitas e justificadas exclusivamente no Plan, e MUST
  respeitar os princípios desta Constitution.
- Domínio e casos de uso MUST NOT depender diretamente de tecnologias específicas;
  tecnologias MUST ser acessadas por meio de contratos definidos pela aplicação.

**Rationale**: evita que a Constitution se torne obsoleta com mudanças de tecnologia e
impede que decisões técnicas passageiras contaminem princípios permanentes.

## Engineering Standards

O projeto adota os seguintes padrões gerais, aplicados em conjunto com os princípios acima.
Salvo indicação explícita de aplicabilidade, cada item vale para as duas aplicações.

- **SOLID**: módulos MUST ter responsabilidade única, ser abertos para extensão e fechados
  para modificação, respeitar substituição de Liskov, expor interfaces enxutas e depender
  de abstrações em vez de implementações concretas.
- **Clean Code**: nomes MUST expressar intenção; funções SHOULD ser pequenas e coesas;
  duplicação SHOULD ser eliminada quando representar o mesmo conhecimento; comentários
  SHOULD explicar o "porquê", não o "o quê".
- **Clean Architecture**: a regra de dependência (Princípio I) é inegociável; entidades e
  casos de uso MUST permanecer independentes de detalhes de entrega e persistência.
- **Test-Driven Development**: conforme Princípio IV; a cobertura MUST priorizar regras de
  negócio e contratos públicos.
- **Error as Value**: conforme Princípio III; todo erro previsível MUST ser modelado
  explicitamente.
- **Separação de Responsabilidades**: cada componente MUST ter um único motivo para mudar;
  validação de formato, regra de negócio, persistência e apresentação MUST NOT ser
  misturadas.
- **Padrões de Arquitetura**: o projeto MAY adotar padrões como DDD, Hexagonal (Ports and
  Adapters), Onion, Clean Architecture ou CQRS, desde que compatíveis com esta
  Constitution. A adoção MUST ser justificada no Plan e SHOULD ser aplicada apenas na
  medida em que o escopo exigir (Princípio V).
- **Semântica HTTP** *(aplica-se somente à API)*: a API MUST usar verbos HTTP conforme sua
  semântica (GET para leitura sem efeitos colaterais; POST para criação ou ações;
  PUT/PATCH para atualização total ou parcial; DELETE para remoção) e MUST retornar
  códigos de status corretos (ex.: 200, 201, 204, 400, 401, 403, 404, 409, 422, 500).
  Respostas de erro MUST seguir um formato padronizado e consistente em toda a API.
- **Segurança e Dados Sensíveis**: senhas MUST NOT ser armazenadas ou registradas em texto
  plano; credenciais e segredos MUST NOT residir no código-fonte; rotas protegidas MUST
  exigir token válido; respostas e logs MUST NOT expor dados sensíveis ou detalhes
  internos.
- **Integridade de Valores Financeiros**: valores monetários e quantidades de criptoativos
  MUST ser representados com precisão exata, sem perdas por arredondamento implícito.
- **Padronização e Sintaxe do Código**: o projeto MUST definir no Plan convenções de
  nomenclatura, formatação e estrutura de diretórios, e MUST aplicá-las de forma
  automatizada e verificável; todo código MUST segui-las de maneira uniforme.
- **Acessibilidade** *(aplica-se somente ao cliente web)*: o cliente web MUST atender
  WCAG 2.2 nível AA. Informação MUST NOT ser transmitida somente por cor. Gráficos MUST
  ter alternativa textual equivalente (ex.: tabela de dados ou descrição que transmita a
  mesma informação).
- **Segurança no Cliente** *(aplica-se somente ao cliente web)*: o token de acesso MUST
  NOT aparecer em URLs, logs ou mensagens de erro. A senha MUST NOT ser persistida no
  dispositivo. Ao sair (logout), todos os dados de sessão e todos os dados do cliente
  (informações pessoais, saldos, investimentos, caches) MUST ser removidos do dispositivo.
- **Integridade Financeira na Interface** *(aplica-se somente ao cliente web)*: valores em
  reais e em BTC MUST ser exibidos exatamente como devolvidos pela API. Derivações e
  estimativas de apresentação (Princípio II) MUST NOT perder precisão e MUST seguir as
  regras de arredondamento da Spec da feature 001 (reais com 2 casas decimais; BTC com 8
  casas decimais, em satoshis; direção de arredondamento única e determinística conforme
  definida na Spec).
- **Localização** *(aplica-se somente ao cliente web)*: a interface MUST estar em
  português do Brasil. Moeda, números e datas MUST seguir o padrão brasileiro (ex.:
  R$ 1.234,56; 0,00028572 BTC; 30/10/2026). Horários MUST ser exibidos no fuso
  America/Sao_Paulo.
- **Responsividade** *(aplica-se somente ao cliente web)*: toda tela MUST ser utilizável de
  360 px de largura até resoluções de desktop, sem rolagem horizontal em nenhuma dessas
  larguras.

## Workflow

O desenvolvimento MUST seguir o fluxo abaixo, em ordem:

1. **Constitution** — define os princípios permanentes que governam todas as etapas.
2. **Spec** — descreve o que deve ser construído e por quê, sem decisões técnicas.
3. **Plan** — define como construir: tecnologias, arquitetura e justificativas, com
   verificação explícita de conformidade com esta Constitution.
4. **Tasks** — decompõe o Plan em tarefas pequenas, ordenadas e verificáveis, incluindo as
   tarefas de teste.
5. **Implementação** — executa as tarefas em pequenas iterações, seguindo o ciclo TDD.
6. **Testes** — valida que todos os testes automatizados passam e que os critérios de
   aceitação da Spec são atendidos.
7. **Revisão** — verifica a conformidade do código com a Spec, o Plan e esta
   Constitution antes da integração.

Nenhuma etapa SHOULD ser pulada; violações justificadas MUST ser registradas no Plan.

## Governance

- **Supremacia**: esta Constitution prevalece sobre quaisquer outras práticas, guias ou
  convenções do projeto. Toda Spec, Plan, Task e revisão MUST verificar conformidade com
  ela.
- **Versionamento semântico**: a Constitution MUST seguir o formato MAJOR.MINOR.PATCH:
  - **MAJOR**: remoção ou redefinição incompatível de princípios ou regras de governança.
  - **MINOR**: adição de princípio ou seção, ou expansão material de orientação existente.
  - **PATCH**: esclarecimentos, ajustes de redação e correções sem efeito semântico.
- **Processo de emendas**: toda emenda MUST ser proposta por escrito contendo a alteração
  pretendida, a motivação, a classificação de versão e o impacto sobre artefatos
  existentes (Specs, Plans, Tasks e código). A emenda MUST ser revisada e aprovada antes
  de entrar em vigor, e MUST atualizar a versão e a data de última emenda.
- **Compatibilidade entre versões**: alterações MINOR e PATCH MUST ser retrocompatíveis
  com artefatos produzidos sob a versão anterior. Alterações MAJOR MUST incluir um plano
  de migração descrevendo como os artefatos existentes serão adequados.
- **Revisão obrigatória**: sempre que uma alteração arquitetural permanente ocorrer, esta
  Constitution MUST ser revisada para confirmar sua aderência ou ser emendada de acordo.
- **Conformidade**: violações de princípios MUST ser justificadas explicitamente no Plan
  (seção de verificação de conformidade) ou corrigidas antes da integração.

**Version**: 1.1.0 | **Ratified**: 2026-10-27 | **Last Amended**: 2026-10-30
