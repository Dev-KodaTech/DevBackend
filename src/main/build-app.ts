import { randomUUID } from 'node:crypto';

import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifyJwt from '@fastify/jwt';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';

import { AuthenticateAccount } from '../modules/accounts/application/authenticate-account.js';
import { Login } from '../modules/accounts/application/login.js';
import { RegisterAccount } from '../modules/accounts/application/register-account.js';
import { Argon2PasswordHasher } from '../modules/accounts/infrastructure/argon2-password-hasher.js';
import { JwtTokenIssuer } from '../modules/accounts/infrastructure/jwt-token-issuer.js';
import { PrismaAccountRepository } from '../modules/accounts/infrastructure/prisma-account-repository.js';
import { registerAccountRoutes } from '../modules/accounts/interface/http/account-routes.js';
import { GetDailyVolume } from '../modules/investments/application/get-daily-volume.js';
import { ListPositions } from '../modules/investments/application/list-positions.js';
import { PurchaseBitcoin } from '../modules/investments/application/purchase-bitcoin.js';
import { RedeemBitcoin } from '../modules/investments/application/redeem-bitcoin.js';
import { PrismaInvestmentReader } from '../modules/investments/infrastructure/prisma-investment-reader.js';
import { PrismaVolumeReader } from '../modules/investments/infrastructure/prisma-volume-reader.js';
import { registerInvestmentRoutes } from '../modules/investments/interface/http/investment-routes.js';
import type { NotificationQueue } from '../modules/notifications/application/notification-queue.js';
import { GetCurrentQuote } from '../modules/quotes/application/get-current-quote.js';
import { GetQuoteHistory } from '../modules/quotes/application/get-quote-history.js';
import type { QuoteProvider } from '../modules/quotes/application/quote-provider.js';
import { PrismaQuoteSnapshotRepository } from '../modules/quotes/infrastructure/prisma-quote-snapshot-repository.js';
import { RedisQuoteCache } from '../modules/quotes/infrastructure/redis-quote-cache.js';
import { registerQuoteRoutes } from '../modules/quotes/interface/http/quote-routes.js';
import { ListStatement } from '../modules/statement/application/list-statement.js';
import { PrismaStatementReader } from '../modules/statement/infrastructure/prisma-statement-reader.js';
import { registerStatementRoutes } from '../modules/statement/interface/http/statement-routes.js';
import { Deposit } from '../modules/wallet/application/deposit.js';
import { GetBalance } from '../modules/wallet/application/get-balance.js';
import { PrismaBalanceReader } from '../modules/wallet/infrastructure/prisma-balance-reader.js';
import { registerWalletRoutes } from '../modules/wallet/interface/http/wallet-routes.js';
import type { Clock } from '../shared/application/clock.js';
import type { IdGenerator } from '../shared/application/id-generator.js';
import type { Env } from '../shared/infrastructure/config/env.js';
import { createLogger } from '../shared/infrastructure/logger/logger.js';
import type { PrismaClient } from '../shared/infrastructure/prisma/prisma-client.js';
import { PrismaFinancialUnitOfWork } from '../shared/infrastructure/prisma/prisma-financial-unit-of-work.js';
import type { Redis } from '../shared/infrastructure/redis/redis-connection.js';
import { registerAuthenticate } from '../shared/interface/http/authenticate.js';
import { registerHealthRoutes } from '../shared/interface/http/health-routes.js';
import { registerErrorHandler } from '../shared/interface/http/problem-details.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ApiDependencies = {
  env: Env;
  /** Requisições por minuto por IP. */
  rateLimit: { global: number; auth: number };
  prisma: PrismaClient;
  redis: Redis;
  clock: Clock;
  idGenerator: IdGenerator;
  notificationQueue: NotificationQueue;
  quoteProvider: QuoteProvider;
};

/** Monta a API sem chamar `ready()` nem `listen()`. */
export function buildApp(deps: ApiDependencies): FastifyInstance {
  const loggerInstance: FastifyBaseLogger = createLogger(deps.env.logLevel);
  const app = fastify({
    loggerInstance,
    // Atrás do nginx do `web`: o IP real vem do X-Forwarded-For, só dos proxies configurados.
    trustProxy: deps.env.trustProxy === undefined ? false : [...deps.env.trustProxy],
    genReqId: (request) => {
      const header = request.headers['x-request-id'];
      return typeof header === 'string' && UUID_PATTERN.test(header) ? header : randomUUID();
    },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  registerErrorHandler(app);

  app.addHook('onRequest', (request, reply, done) => {
    void reply.header('x-request-id', request.id);
    done();
  });

  void app.register(fastifyHelmet);
  void app.register(fastifyCors, {
    origin: deps.env.corsOrigins.length === 0 ? false : [...deps.env.corsOrigins],
  });
  void app.register(fastifyRateLimit, {
    global: true,
    max: deps.rateLimit.global,
    timeWindow: '1 minute',
    redis: deps.redis,
    nameSpace: 'rate-limit:',
    errorResponseBuilder: (_request, context) =>
      Object.assign(new Error('Rate limit exceeded'), {
        statusCode: context.statusCode,
        retryAfterSeconds: Math.ceil(context.ttl / 1000),
      }),
  });
  void app.register(fastifyJwt, {
    secret: deps.env.jwt.secret,
    sign: { algorithm: 'HS256' },
    verify: { algorithms: ['HS256'] },
  });
  void app.register(fastifySwagger, {
    openapi: {
      openapi: '3.1.0',
      info: { title: 'API de Investimento em Bitcoins', version: '1.0.0' },
      components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      },
    },
    transform: jsonSchemaTransform,
  });
  void app.register(fastifySwaggerUi, { routePrefix: '/docs', staticCSP: true });

  const accounts = new PrismaAccountRepository(deps.prisma);
  const passwordHasher = new Argon2PasswordHasher();
  const tokenIssuer = new JwtTokenIssuer(
    (payload, options) => app.jwt.sign(payload, options),
    deps.env.jwt.expiresInSeconds,
  );
  registerAuthenticate(app, new AuthenticateAccount(accounts));
  const financialUnitOfWork = new PrismaFinancialUnitOfWork(deps.prisma, deps.clock);
  const quoteCache = new RedisQuoteCache(deps.redis);
  const getCurrentQuote = new GetCurrentQuote(deps.quoteProvider, quoteCache, deps.clock);
  const getQuoteHistory = new GetQuoteHistory(
    new PrismaQuoteSnapshotRepository(deps.prisma, deps.idGenerator, deps.clock),
    quoteCache,
    deps.clock,
  );

  // Rotas em plugins para serem registradas depois do swagger (que coleta as rotas via onRoute).
  void app.register((scope, _options, done) => {
    registerHealthRoutes(scope, {
      database: async () => {
        await deps.prisma.$queryRaw`SELECT 1`;
        return true;
      },
      redis: async () => (await deps.redis.ping()) === 'PONG',
    });
    registerAccountRoutes(scope, {
      registerAccount: new RegisterAccount(accounts, passwordHasher, deps.idGenerator, deps.clock),
      login: new Login(accounts, passwordHasher, tokenIssuer),
      authRateLimitPerMinute: deps.rateLimit.auth,
    });
    registerWalletRoutes(scope, {
      deposit: new Deposit(
        financialUnitOfWork,
        deps.notificationQueue,
        deps.clock,
        deps.idGenerator,
        app.log,
      ),
      getBalance: new GetBalance(new PrismaBalanceReader(deps.prisma)),
    });
    registerQuoteRoutes(scope, { getCurrentQuote, getQuoteHistory });
    registerInvestmentRoutes(scope, {
      purchaseBitcoin: new PurchaseBitcoin(
        getCurrentQuote,
        financialUnitOfWork,
        deps.notificationQueue,
        deps.clock,
        deps.idGenerator,
        app.log,
      ),
      listPositions: new ListPositions(getCurrentQuote, new PrismaInvestmentReader(deps.prisma)),
      redeemBitcoin: new RedeemBitcoin(
        getCurrentQuote,
        financialUnitOfWork,
        deps.notificationQueue,
        deps.clock,
        deps.idGenerator,
        app.log,
      ),
      getDailyVolume: new GetDailyVolume(new PrismaVolumeReader(deps.prisma), deps.clock),
    });
    registerStatementRoutes(scope, {
      listStatement: new ListStatement(new PrismaStatementReader(deps.prisma), deps.clock),
    });
    done();
  });

  return app;
}
