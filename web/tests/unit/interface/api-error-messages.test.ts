import { describe, expect, it } from 'vitest';
import {
  API_ERROR_KINDS,
  type ApiError,
  type ApiErrorKind,
} from '../../../src/application/api-error';
import {
  fieldMessageFor,
  hasRetryAction,
  linkFor,
  messageFor,
} from '../../../src/interface/errors/api-error-messages';
import { sampleError, TECHNICAL_TERMS } from '../../support/api-errors';

describe('messageFor', () => {
  it.each(API_ERROR_KINDS)('%s → mensagem pt-BR sem detalhes técnicos', (kind) => {
    const message = messageFor(sampleError(kind));
    expect(message.trim()).not.toBe('');
    for (const term of TECHNICAL_TERMS) expect(message).not.toContain(term);
  });

  it('RateLimited interpola os segundos', () => {
    expect(messageFor({ kind: 'RateLimited', retryAfterSeconds: 30 })).toBe(
      'Muitas tentativas. Aguarde 30 segundos e tente de novo.',
    );
  });

  it('InvalidAmount muda conforme o contexto', () => {
    const error: ApiError = { kind: 'InvalidAmount' };
    expect(messageFor(error, 'buy')).toBe(
      'Valor pequeno demais para comprar ao menos 0,00000001 BTC nesta cotação',
    );
    expect(messageFor(error, 'deposit')).toBe(
      'Informe um valor maior que zero com até 2 casas decimais',
    );
    expect(messageFor(error, 'sell')).toBe(messageFor(error, 'deposit'));
  });

  it('textos da tabela de contracts/api-client.md', () => {
    expect(messageFor({ kind: 'InvalidCredentials' })).toBe('E-mail ou senha incorretos');
    expect(messageFor({ kind: 'InsufficientBalance' })).toBe('Saldo insuficiente para esta compra');
    expect(messageFor({ kind: 'OutcomeUnknown' })).toBe(
      'Não foi possível confirmar se a operação foi concluída. Confira seu saldo e o extrato antes de tentar de novo.',
    );
  });
});

describe('fieldMessageFor', () => {
  it.each([
    ['name', 'Informe um nome com até 120 caracteres'],
    ['email', 'Informe um e-mail válido'],
    ['password', 'A senha deve ter entre 8 e 128 caracteres'],
    ['desconhecido', 'Verifique os dados informados'],
  ])('%s → %s', (field, expected) => {
    expect(fieldMessageFor(field)).toBe(expected);
  });
});

describe('hasRetryAction', () => {
  const withRetry: ApiErrorKind[] = [
    'QuoteUnavailable',
    'InternalError',
    'NetworkError',
    'Timeout',
    'ContractViolation',
    'NotFound',
  ];

  it.each(API_ERROR_KINDS)('%s', (kind) => {
    expect(hasRetryAction(kind)).toBe(withRetry.includes(kind));
  });
});

describe('linkFor', () => {
  it('EmailAlreadyRegistered aponta para /login', () => {
    expect(linkFor('EmailAlreadyRegistered')).toEqual({ to: '/login', label: 'Entrar' });
    expect(linkFor('InternalError')).toBeNull();
  });
});
