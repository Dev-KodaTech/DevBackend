// Textos da interface em pt-BR, centralizados (Engineering Standards › Localização).
// Interpolações são funções tipadas; nenhum texto inclui detalhe técnico da API.

export const APP_NAME = 'Bitcoins';

export const screenTitles = {
  login: 'Entrar',
  register: 'Criar conta',
  dashboard: 'Dashboard',
  deposit: 'Depósito',
  buy: 'Compra',
  sell: 'Venda',
  positions: 'Posição',
  statement: 'Extrato',
  market: 'Mercado',
  notFound: 'Página não encontrada',
  routeError: 'Algo deu errado',
} as const;

export const navigation = {
  label: 'Principal',
  menu: 'Menu',
  skipToContent: 'Ir para o conteúdo',
  items: [
    { to: '/', label: screenTitles.dashboard },
    { to: '/deposito', label: screenTitles.deposit },
    { to: '/compra', label: screenTitles.buy },
    { to: '/venda', label: screenTitles.sell },
    { to: '/posicao', label: screenTitles.positions },
    { to: '/extrato', label: screenTitles.statement },
    { to: '/mercado', label: screenTitles.market },
  ],
} as const;

export const fields = {
  name: 'Nome',
  email: 'E-mail',
  password: 'Senha',
  passwordConfirmation: 'Confirme a senha',
  amount: 'Valor (R$)',
  from: 'Data inicial',
  to: 'Data final',
} as const;

export const actions = {
  login: 'Entrar',
  register: 'Criar conta',
  confirm: 'Confirmar',
  cancel: 'Cancelar',
  logout: 'Sair',
  refreshNow: 'Atualizar agora',
  retry: 'Tentar de novo',
  retryBlock: (blockName: string) => `Tentar de novo: ${blockName}`,
  showTable: 'Ver como tabela',
  showChart: 'Ver como gráfico',
  applyFilter: 'Aplicar filtro',
  clearFilter: 'Limpar',
  reload: 'Recarregar',
  goToLogin: 'Ir para o login',
  goToDashboard: 'Ir para o Dashboard',
} as const;

export const notices = {
  simulatedDeposit: 'Depósito simulado: nenhum dinheiro real é movimentado',
  estimateNotBinding: 'Estimativa, não vinculante',
  buyUsesConfirmationQuote:
    'A compra usará a cotação do momento da confirmação; o resultado pode diferir levemente',
  sellUsesConfirmationQuote: 'A venda usará a cotação do momento da confirmação',
  sellExplanation:
    'A venda resgata primeiro os investimentos mais antigos. Se o valor pedido cobrir só parte de um investimento, ele é encerrado e o restante é reinvestido automaticamente com a cotação original. As duas operações aparecem no extrato.',
  spreadExplanation:
    'A cotação de compra (usada para calcular o valor atual dos seus investimentos) é menor que a cotação de venda (usada nas suas compras). Essa diferença, o spread, faz o valor atual começar abaixo do valor investido.',
  confirmationEmail: 'Um e-mail de confirmação será enviado',
  derivedFromPosition: 'derivado da posição atual',
} as const;

export const states = {
  loading: 'carregando',
  loadingBlock: (blockName: string) => `Carregando ${blockName}`,
  stale: 'desatualizada',
  staleAt: (time: string) => `desatualizada (${time})`,
  unavailable: 'indisponível',
  up: 'alta',
  down: 'queda',
  flat: 'estável',
  notApplicable: 'não se aplica',
  gapBetween: (from: string, to: string) => `Sem registro entre ${from} e ${to}`,
  noEntries90Days: 'Nenhuma movimentação nos últimos 90 dias',
  noInvestments: 'Você ainda não tem investimentos',
  noHistory: 'Nenhum registro nas últimas 24 horas',
  current: 'atual',
} as const;

/** Nomes de bloco usados em "Carregando {bloco}" e "Tentar de novo: {bloco}". */
export const blockNames = {
  positions: 'posição',
  quote: 'cotação',
  chart: 'gráfico',
  dailyVolume: 'volume do dia',
  recentEntries: 'últimas movimentações',
  statement: 'extrato',
} as const;

export const entryTypes = {
  DEPOSIT: 'Depósito',
  PURCHASE: 'Compra',
  REDEMPTION: 'Resgate',
  REINVESTMENT: 'Reinvestimento',
} as const;

export const quotePanel = {
  buyPrice: 'Cotação de compra',
  sellPrice: 'Cotação de venda',
  at: (time: string) => `às ${time}`,
  spread: 'Spread',
  spreadValue: (amount: string, share: string | null) =>
    share === null ? amount : `${amount} (${share})`,
  onDate: (date: string) => `de ${date}`,
} as const;

export const dashboard = {
  sections: {
    summary: 'Resumo da carteira',
    chart: 'Cotação nas últimas 24 horas',
    dailyVolume: 'Volume do dia',
    recentEntries: 'Últimas movimentações',
  },
  summary: {
    balance: 'Saldo disponível',
    totalInvested: 'Total investido',
    currentGrossValue: 'Valor bruto atual',
    result: 'Resultado',
    variation: 'Variação total',
    derivedAt: (time: string) => `${notices.derivedFromPosition} às ${time}`,
    buyInvite: 'Comprar bitcoin',
    patrimony: 'Patrimônio total',
    patrimonyHint: 'saldo disponível + valor bruto atual',
    allocation: 'Divisão do patrimônio',
    cashShare: (share: string) => `Reais · ${share}`,
    bitcoinShare: (share: string) => `Bitcoin · ${share}`,
  },
  quickActions: {
    deposit: 'Depositar',
    sell: 'Vender',
    buy: 'Comprar BTC',
  },
  chart: {
    viewLabel: 'Exibição do histórico',
    chartLabel: 'Gráfico das cotações de compra e de venda nas últimas 24 horas',
    chartDescription: (slots: number) =>
      `Gráfico de linhas das cotações de compra (linha contínua) e de venda (linha tracejada) nas últimas 24 horas, ${slots} horários de 10 em 10 minutos; use as setas para ler cada ponto ou veja como tabela`,
    tableCaption: 'Cotações de compra e de venda nas últimas 24 horas',
    time: 'Horário',
    buy: 'Compra',
    sell: 'Venda',
    legendBuy: 'compra (linha contínua)',
    legendSell: 'venda (linha tracejada)',
    refresh: 'Atualizar histórico',
    timeOnDate: (time: string, dayMonth: string) => `${time} de ${dayMonth}`,
  },
  dailyVolume: {
    bought: (btc: string) => `${btc} comprados`,
    sold: (btc: string) => `${btc} vendidos`,
    on: (date: string) => `em ${date}`,
    refresh: 'Atualizar volume',
  },
  recentEntries: {
    seeStatement: 'Ver extrato',
    makeDeposit: 'Fazer um depósito',
  },
} as const;

export const operationResult = {
  newOperation: 'Nova operação',
  checkBalance: 'Ver saldo no Dashboard',
  checkStatement: 'Ver extrato',
  checkPositions: 'Ver posição',
} as const;

/** Elementos comuns às telas de Depósito, Compra e Venda. */
export const operation = {
  steps: {
    value: 'Valor',
    preview: 'Prévia',
    done: 'Confirmação',
  },
  quickAmounts: 'Valores rápidos',
  estimate: 'Estimativa',
  notBinding: 'não vinculante',
  summary: 'Resumo',
  pending: '—',
} as const;

export const deposit = {
  description: 'Adicione saldo em reais para comprar bitcoin.',
  formTitle: 'Quanto você quer depositar?',
  currentBalance: 'Saldo atual',
  depositLine: 'Depósito',
  balanceAfter: 'Saldo após o depósito',
  addAmount: (value: string) => `+ ${value}`,
  confirm: 'Confirmar depósito',
  resultTitle: 'Depósito realizado',
  amount: 'Valor depositado',
  newBalance: 'Novo saldo',
  occurredAt: 'Data e hora',
} as const;

export const preview = {
  title: { buy: 'Prévia da compra', sell: 'Prévia da venda' },
  amount: { buy: 'Valor', sell: 'Valor solicitado' },
  quotePrice: { buy: quotePanel.sellPrice, sell: quotePanel.buyPrice },
  estimatedBtc: { buy: 'Quantidade estimada', sell: 'Quantidade estimada a vender' },
  notice: { buy: notices.buyUsesConfirmationQuote, sell: notices.sellUsesConfirmationQuote },
  priceAt: (price: string, time: string) => `${price} (${time})`,
} as const;

export const buy = {
  description: 'Converta saldo em bitcoin pela cotação de venda.',
  stepsLabel: 'Etapas da compra',
  formTitle: 'Quanto você quer investir?',
  youGet: 'Você recebe aproximadamente',
  amountLine: 'Valor',
  balanceAfter: 'Saldo após a compra',
  allBalance: 'Todo o saldo',
  overBalance: 'Valor acima do saldo disponível',
  balance: 'Saldo disponível',
  makeDeposit: 'Depositar',
  openPreview: 'Ver prévia',
  quoteRequired: 'Prévia e compra ficam indisponíveis até obtermos uma cotação atual.',
  resultTitle: 'Compra realizada',
  amountInvested: 'Valor investido',
  btcAmount: 'BTC comprado',
  price: 'Cotação usada',
  purchasedAt: 'Data e hora',
  newBalance: 'Novo saldo',
} as const;

export const sell = {
  description: 'Resgate parte ou toda a sua posição em bitcoin para o saldo em reais.',
  stepsLabel: 'Etapas da venda',
  formTitle: 'Quanto você quer resgatar?',
  estimatedBtc: 'Quantidade estimada a vender',
  amountLine: 'Valor solicitado',
  balanceAfter: 'Saldo após a venda',
  remaining: 'Posição restante',
  shareOfPosition: (share: string) => `${share} da posição disponível`,
  partLabel: 'Parte da posição',
  percent: (value: string) => `${value}%`,
  all: 'Tudo',
  overAvailable: 'Valor acima do disponível para resgate',
  howItWorks: 'Como funciona a venda',
  /** As três partes de `notices.sellExplanation`, em passos. */
  howItWorksSteps: [
    'A venda resgata primeiro os investimentos mais antigos.',
    'Se o valor pedido cobrir só parte de um investimento, ele é encerrado e o restante é reinvestido automaticamente com a cotação original.',
    'As duas operações aparecem no extrato.',
  ],
  available: 'Disponível para resgate',
  positionAt: (time: string) => `posição às ${time}`,
  stale: 'desatualizado',
  noInvestments: 'Você não tem investimentos para resgatar',
  buyInvite: 'Comprar bitcoin',
  openPreview: 'Ver prévia',
  quoteRequired: 'Prévia e venda ficam indisponíveis até obtermos uma cotação atual.',
  resultTitle: 'Venda realizada',
  amountRedeemed: 'Valor resgatado',
  btcSold: 'BTC vendido',
  price: 'Cotação usada',
  occurredAt: 'Data e hora',
  newBalance: 'Novo saldo',
  reinvestmentTitle: 'Reinvestimento',
  reinvestmentBtc: 'Quantidade de BTC',
  reinvestmentAmount: 'Valor reinvestido',
  reinvestmentPrice: 'Cotação original',
  reinvestmentPurchasedAt: 'Data da compra original',
} as const;

export const positions = {
  description: 'Seus investimentos ativos, do mais antigo para o mais recente.',
  activeTitle: 'Investimentos ativos',
  count: (count: number) => (count === 1 ? '1 investimento' : `${count} investimentos`),
  totalBtc: 'Total em BTC',
  spreadTitle: 'Por que o valor atual começa abaixo do investido?',
  caption: 'Investimentos ativos, do mais antigo para o mais recente',
  purchasedAt: 'Data da compra',
  amountInvested: 'Valor investido',
  btcAmount: 'Quantidade de BTC',
  purchasePrice: 'Cotação na compra',
  variation: 'Variação',
  currentGrossValue: 'Valor bruto atual',
  totals: 'Totais da posição',
  totalInvested: 'Total investido',
  result: 'Resultado',
  quotedAt: (time: string) => `${quotePanel.buyPrice} às ${time}`,
  buyInvite: 'Comprar bitcoin',
} as const;

export const statement = {
  description: 'Todas as movimentações da sua conta no período escolhido.',
  periodLabel: 'Período',
  quickPeriod: 'Período rápido',
  lastDays: (days: number) => `${days} dias`,
  totals: 'Totais do período',
  typeTotal: (label: string, count: number) => `${label} · ${count}`,
  typePlural: {
    DEPOSIT: 'Depósitos',
    PURCHASE: 'Compras',
    REDEMPTION: 'Resgates',
    REINVESTMENT: 'Reinvestimentos',
  },
  entriesTitle: 'Movimentações',
  typeFilter: 'Tipo de movimentação',
  allTypes: (count: number) => `Todos · ${count}`,
  noEntriesOfType: 'Nenhuma movimentação deste tipo no período',
  caption: 'Movimentações, da mais recente para a mais antiga',
  type: 'Tipo',
  occurredAt: 'Data e hora',
  amount: 'Valor',
  btcAmount: 'Quantidade de BTC',
  price: 'Cotação',
  filter: 'Filtro do extrato',
  period: (from: string, to: string) => `Período consultado: ${from} a ${to}`,
  noEntries: 'Nenhuma movimentação no período',
  stale: 'desatualizado',
} as const;

export const market = {
  description: 'Cotação do bitcoin, histórico das últimas 24 horas e volume negociado hoje.',
  sections: {
    quote: 'Cotação atual',
    chart: dashboard.sections.chart,
    dailyVolume: dashboard.sections.dailyVolume,
  },
} as const;

export const balanceIndicator = {
  label: 'Saldo disponível',
  blockName: 'saldo',
  stale: 'desatualizado',
  lastKnown: (value: string) => `(último: ${value})`,
  unavailable: 'Não foi possível consultar o saldo',
} as const;

export const sessionReasons = {
  expired: 'Sua sessão expirou. Entre novamente para continuar.',
  'expired-during-operation':
    'Sua sessão expirou durante uma operação. Entre novamente para continuar.',
  'account-created': 'Conta criada. Entre para continuar.',
} as const;

export const verifyOperation = 'Confira saldo e extrato antes de tentar de novo';

export const errorScreens = {
  notFoundMessage: 'Não encontramos a página que você procurou.',
  routeErrorMessage: 'Não foi possível exibir esta tela agora. Tente de novo em instantes.',
  rootErrorMessage: 'Não foi possível carregar a aplicação. Recarregue a página ou volte ao login.',
} as const;

export const formErrors = {
  nameRequired: 'Informe seu nome',
  nameTooLong: 'O nome pode ter até 120 caracteres',
  emailInvalid: 'Informe um e-mail válido',
  passwordRequired: 'Informe sua senha',
  passwordTooShort: 'A senha deve ter ao menos 8 caracteres',
  passwordTooLong: 'A senha pode ter até 128 caracteres',
  passwordMismatch: 'As senhas não conferem',
  amountEmpty: 'Informe um valor',
  amountTooManyDecimals: 'Use no máximo 2 casas decimais',
  amountZero: 'Informe um valor maior que zero',
  amountInvalidFormat: 'Use o formato 1.234,56',
  amountTooLarge: 'Valor grande demais',
  dateInvalid: 'Informe uma data válida (dd/mm/aaaa)',
} as const;

/** Painel e textos de apoio das telas de Entrar e Criar conta. */
export const auth = {
  tagline: 'Invista em bitcoin com simplicidade.',
  intro: 'Acompanhe saldo, posição e cotação num só lugar.',
  featuresLabel: 'O que você encontra',
  features: [
    'Depósitos simulados para experimentar sem risco',
    'Compra e venda pela cotação do momento, com prévia antes de confirmar',
    'Posição, extrato e histórico de 24 horas sempre à mão',
  ],
  footnote: 'Nenhum dinheiro real é movimentado.',
  loginDescription: 'Acesse sua carteira para continuar.',
  registerDescription: 'Leva menos de um minuto. Você começa com saldo zero.',
  passwordHint: 'Mínimo de 8 caracteres',
} as const;

export const authLinks = {
  noAccount: 'Ainda não tem conta?',
  hasAccount: 'Já tem conta?',
} as const;
