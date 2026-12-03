import { isIP } from 'node:net';

import { z } from 'zod';

import { err, ok, type Result } from '../../domain/result.js';

const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

const isIpOrCidr = (value: string): boolean => {
  const [address = '', prefix, ...rest] = value.split('/');
  const version = isIP(address);
  if (version === 0 || rest.length > 0) return false;
  if (prefix === undefined) return true;
  const bits = Number(prefix);
  return /^\d+$/.test(prefix) && bits <= (version === 4 ? 32 : 128);
};

/**
 * Proxies confiáveis para `X-Forwarded-For`: lista de IPs/CIDRs separados por vírgula.
 * Número de hops não é aceito (o Fastify 5 o trata como "não confiar") e `true`/`*` permitiria
 * forjar o IP usado pelo rate limit.
 */
const trustProxySchema = z.string().transform((value, ctx): string[] => {
  const entries = value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '');
  if (entries.length > 0 && entries.every(isIpOrCidr)) return entries;
  ctx.addIssue({ code: 'custom', message: 'use IPs ou CIDRs separados por vírgula' });
  return z.NEVER;
});

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().default('0.0.0.0'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z.enum(LOG_LEVELS).default('info'),
    DATABASE_URL: z.url(),
    REDIS_URL: z.url(),
    JWT_SECRET: z.string().min(32, 'deve ter pelo menos 32 caracteres'),
    JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(3600),
    CORS_ORIGINS: z.string().default(''),
    TRUST_PROXY: trustProxySchema.optional(),
    RATE_LIMIT_GLOBAL_PER_MINUTE: z.coerce.number().int().positive().default(120),
    RATE_LIMIT_AUTH_PER_MINUTE: z.coerce.number().int().positive().default(10),
    QUOTE_SOURCE_URL: z.url().default('https://api.mercadobitcoin.net/api/v4/tickers?symbols=BTC-BRL'),
    EMAIL_PROVIDER: z.enum(['brevo', 'smtp']).default('smtp'),
    EMAIL_FROM: z.string().min(1),
    SMTP_HOST: z.string().default('localhost'),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
    BREVO_API_KEY: z.string().optional(),
  })
  .refine((env) => env.EMAIL_PROVIDER !== 'brevo' || env.BREVO_API_KEY !== undefined, {
    path: ['BREVO_API_KEY'],
    message: 'obrigatória quando EMAIL_PROVIDER=brevo',
  });

export type LogLevel = (typeof LOG_LEVELS)[number];

export type Env = {
  readonly nodeEnv: 'development' | 'test' | 'production';
  readonly host: string;
  readonly port: number;
  readonly logLevel: LogLevel;
  readonly databaseUrl: string;
  readonly redisUrl: string;
  readonly jwt: { readonly secret: string; readonly expiresInSeconds: number };
  /** Vazio = nenhuma origem permitida. */
  readonly corsOrigins: readonly string[];
  /** `undefined` = não confia em proxy: `request.ip` é o IP do socket. */
  readonly trustProxy: readonly string[] | undefined;
  readonly rateLimit: { readonly globalPerMinute: number; readonly authPerMinute: number };
  readonly quoteSourceUrl: string;
  readonly email: {
    readonly provider: 'brevo' | 'smtp';
    readonly from: string;
    readonly smtp: { readonly host: string; readonly port: number };
    readonly brevoApiKey: string | undefined;
  };
};

export type InvalidEnv = { readonly kind: 'InvalidEnv'; readonly issues: readonly string[] };

/** Lê e valida as variáveis de ambiente; variáveis vazias contam como ausentes. */
export function loadEnv(source: Record<string, string | undefined>): Result<Env, InvalidEnv> {
  const present = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value !== ''),
  );
  const parsed = schema.safeParse(present);

  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    return err({ kind: 'InvalidEnv', issues });
  }

  const env = parsed.data;
  return ok({
    nodeEnv: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    databaseUrl: env.DATABASE_URL,
    redisUrl: env.REDIS_URL,
    jwt: { secret: env.JWT_SECRET, expiresInSeconds: env.JWT_EXPIRES_IN_SECONDS },
    corsOrigins: env.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ''),
    trustProxy: env.TRUST_PROXY,
    rateLimit: {
      globalPerMinute: env.RATE_LIMIT_GLOBAL_PER_MINUTE,
      authPerMinute: env.RATE_LIMIT_AUTH_PER_MINUTE,
    },
    quoteSourceUrl: env.QUOTE_SOURCE_URL,
    email: {
      provider: env.EMAIL_PROVIDER,
      from: env.EMAIL_FROM,
      smtp: { host: env.SMTP_HOST, port: env.SMTP_PORT },
      brevoApiKey: env.BREVO_API_KEY,
    },
  });
}
