import { randomUUID } from 'node:crypto';

import fastifyCors from '@fastify/cors';
import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifySwagger from '@fastify/swagger';
import fastifySwaggerUi from '@fastify/swagger-ui';
import fastify, { type FastifyBaseLogger, type FastifyInstance } from 'fastify';
import {
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
} from 'fastify-type-provider-zod';

import type { NotificationQueue } from '../modules/notifications/application/notification-queue.js';
import type { Clock } from '../shared/application/clock.js';
import type { IdGenerator } from '../shared/application/id-generator.js';
import type { Env } from '../shared/infrastructure/config/env.js';
import { createLogger } from '../shared/infrastructure/logger/logger.js';
import type { PrismaClient } from '../shared/infrastructure/prisma/prisma-client.js';
import type { Redis } from '../shared/infrastructure/redis/redis-connection.js';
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
};

/** Monta a API sem chamar `ready()` nem `listen()`. */
export function buildApp(deps: ApiDependencies): FastifyInstance {
  const loggerInstance: FastifyBaseLogger = createLogger(deps.env.logLevel);
  const app = fastify({
    loggerInstance,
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

  // Rotas em plugins para serem registradas depois do swagger (que coleta as rotas via onRoute).
  void app.register((scope, _options, done) => {
    registerHealthRoutes(scope, {
      database: async () => {
        await deps.prisma.$queryRaw`SELECT 1`;
        return true;
      },
      redis: async () => (await deps.redis.ping()) === 'PONG',
    });
    done();
  });

  return app;
}
