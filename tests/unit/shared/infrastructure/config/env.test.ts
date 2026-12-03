import { describe, expect, it } from 'vitest';

import { loadEnv } from '../../../../../src/shared/infrastructure/config/env.js';

const required = {
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/bitcoins',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'x'.repeat(32),
  EMAIL_FROM: 'Bitcoin Investimentos <no-reply@example.com>',
};

describe('loadEnv', () => {
  it('aplica os valores padrão', () => {
    const result = loadEnv(required);

    expect(result.isOk).toBe(true);
    if (!result.isOk) return;
    expect(result.value).toMatchObject({
      nodeEnv: 'development',
      host: '0.0.0.0',
      port: 3000,
      logLevel: 'info',
      jwt: { secret: 'x'.repeat(32), expiresInSeconds: 3600 },
      corsOrigins: [],
      rateLimit: { globalPerMinute: 120, authPerMinute: 10 },
      quoteSourceUrl: 'https://api.mercadobitcoin.net/api/v4/tickers?symbols=BTC-BRL',
      email: { provider: 'smtp', smtp: { host: 'localhost', port: 1025 } },
    });
  });

  it('converte números e separa CORS_ORIGINS por vírgula', () => {
    const result = loadEnv({
      ...required,
      PORT: '8080',
      JWT_EXPIRES_IN_SECONDS: '600',
      CORS_ORIGINS: 'https://a.example, https://b.example',
      RATE_LIMIT_GLOBAL_PER_MINUTE: '60',
      RATE_LIMIT_AUTH_PER_MINUTE: '5',
    });

    expect(result.isOk).toBe(true);
    if (!result.isOk) return;
    expect(result.value.port).toBe(8080);
    expect(result.value.jwt.expiresInSeconds).toBe(600);
    expect(result.value.corsOrigins).toEqual(['https://a.example', 'https://b.example']);
    expect(result.value.rateLimit).toEqual({ globalPerMinute: 60, authPerMinute: 5 });
  });

  it('variáveis vazias usam o valor padrão', () => {
    const result = loadEnv({ ...required, PORT: '', BREVO_API_KEY: '' });

    expect(result.isOk).toBe(true);
    if (result.isOk) expect(result.value.port).toBe(3000);
  });

  it('JWT_SECRET com menos de 32 caracteres → erro', () => {
    const result = loadEnv({ ...required, JWT_SECRET: 'x'.repeat(31) });

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error.issues.join()).toContain('JWT_SECRET');
  });

  it('EMAIL_PROVIDER fora de brevo|smtp → erro', () => {
    const result = loadEnv({ ...required, EMAIL_PROVIDER: 'sendgrid' });

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error.issues.join()).toContain('EMAIL_PROVIDER');
  });

  it('EMAIL_PROVIDER=brevo sem BREVO_API_KEY → erro', () => {
    const result = loadEnv({ ...required, EMAIL_PROVIDER: 'brevo' });

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error.issues.join()).toContain('BREVO_API_KEY');
  });

  it('EMAIL_PROVIDER=brevo com BREVO_API_KEY → ok', () => {
    const result = loadEnv({ ...required, EMAIL_PROVIDER: 'brevo', BREVO_API_KEY: 'key' });

    expect(result.isOk).toBe(true);
    if (result.isOk)
      expect(result.value.email).toMatchObject({ provider: 'brevo', brevoApiKey: 'key' });
  });

  it('variável obrigatória ausente → erro', () => {
    const result = loadEnv({ ...required, DATABASE_URL: undefined });

    expect(result.isOk).toBe(false);
    if (!result.isOk) expect(result.error.issues.join()).toContain('DATABASE_URL');
  });

  describe('TRUST_PROXY', () => {
    it('ausente ou vazio → não confia em proxy', () => {
      for (const source of [required, { ...required, TRUST_PROXY: '' }]) {
        const result = loadEnv(source);
        expect(result.isOk).toBe(true);
        if (result.isOk) expect(result.value.trustProxy).toBeUndefined();
      }
    });

    it('IPs e CIDRs (IPv4 e IPv6) separados por vírgula', () => {
      const result = loadEnv({
        ...required,
        TRUST_PROXY: '10.203.0.10, 172.16.0.0/12,fd00::/8 ,::1',
      });

      expect(result.isOk).toBe(true);
      if (result.isOk) {
        expect(result.value.trustProxy).toEqual([
          '10.203.0.10',
          '172.16.0.0/12',
          'fd00::/8',
          '::1',
        ]);
      }
    });

    it.each([
      'true',
      '*',
      '1',
      '2',
      'nginx',
      '10.0.0.0/33',
      '10.0.0.1/',
      '10.0.0/8',
      ',',
      '10.0.0.1/8/1',
    ])('%s → erro (hops, "confiar em todos" e valores inválidos são recusados)', (value) => {
      const result = loadEnv({ ...required, TRUST_PROXY: value });

      expect(result.isOk).toBe(false);
      if (!result.isOk) expect(result.error.issues.join()).toContain('TRUST_PROXY');
    });
  });
});
