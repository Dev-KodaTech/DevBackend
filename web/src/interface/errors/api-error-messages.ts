import type { ApiError, ApiErrorKind } from '../../application/api-error';

// Tabela "problem type → ApiError → mensagem" de contracts/api-client.md. Nenhuma mensagem
// inclui detail, requestId, status, URL ou token (FR-059).

export type ErrorContext = 'deposit' | 'buy' | 'sell' | 'generic';

const FIELD_MESSAGES: Readonly<Record<string, string>> = {
  name: 'Informe um nome com até 120 caracteres',
  email: 'Informe um e-mail válido',
  password: 'A senha deve ter entre 8 e 128 caracteres',
};

const UNKNOWN_FIELD = 'Verifique os dados informados';

export const fieldMessageFor = (field: string): string => FIELD_MESSAGES[field] ?? UNKNOWN_FIELD;

export const messageFor = (error: ApiError, context: ErrorContext = 'generic'): string => {
  switch (error.kind) {
    case 'ValidationFailed':
      return UNKNOWN_FIELD;
    case 'InvalidAmount':
      return context === 'buy'
        ? 'Valor pequeno demais para comprar ao menos 0,00000001 BTC nesta cotação'
        : 'Informe um valor maior que zero com até 2 casas decimais';
    case 'InvalidDateRange':
      return 'Intervalo inválido: a data inicial não pode ser depois da final e o período não pode passar de 366 dias';
    case 'InvalidCredentials':
      return 'E-mail ou senha incorretos';
    case 'Unauthenticated':
      return 'Sua sessão expirou. Entre novamente para continuar.';
    case 'NotFound':
      return 'Não foi possível encontrar o que você pediu';
    case 'EmailAlreadyRegistered':
      return 'Este e-mail já está cadastrado.';
    case 'InsufficientBalance':
      return 'Saldo insuficiente para esta compra';
    case 'RedemptionExceedsAvailable':
      return 'O valor pedido é maior que o disponível para resgate';
    case 'RateLimited':
      return `Muitas tentativas. Aguarde ${String(error.retryAfterSeconds)} segundos e tente de novo.`;
    case 'QuoteUnavailable':
      return 'Cotação indisponível no momento.';
    case 'InternalError':
      return 'Algo deu errado do nosso lado.';
    case 'NetworkError':
      return 'Sem conexão. Verifique sua internet e tente de novo.';
    case 'Timeout':
      return 'O servidor demorou para responder.';
    case 'OutcomeUnknown':
      return context === 'buy' || context === 'sell'
        ? 'Não foi possível confirmar se a operação foi concluída. Confira seu saldo, sua posição e o extrato antes de tentar de novo.'
        : 'Não foi possível confirmar se a operação foi concluída. Confira seu saldo e o extrato antes de tentar de novo.';
    case 'ContractViolation':
      return 'Recebemos uma resposta inesperada.';
  }
};

const RETRY_ACTION: ReadonlySet<ApiErrorKind> = new Set([
  'QuoteUnavailable',
  'InternalError',
  'NetworkError',
  'Timeout',
  'ContractViolation',
  'NotFound',
]);

/** Erros de bloco que oferecem "Tentar de novo". */
export const hasRetryAction = (kind: ApiErrorKind): boolean => RETRY_ACTION.has(kind);

/** Atalho exibido junto à mensagem, quando houver. */
export const linkFor = (kind: ApiErrorKind): { to: '/login'; label: string } | null =>
  kind === 'EmailAlreadyRegistered' ? { to: '/login', label: 'Entrar' } : null;
