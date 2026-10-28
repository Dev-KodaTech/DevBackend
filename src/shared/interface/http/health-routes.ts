import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';

export type HealthChecks = {
  database(): Promise<boolean>;
  redis(): Promise<boolean>;
};

const checkStatus = z.enum(['ok', 'down']);

const healthResponse = {
  200: z.object({ status: z.literal('ok') }),
  503: z.object({
    status: z.literal('degraded'),
    checks: z.object({ database: checkStatus, redis: checkStatus }),
  }),
};

const toStatus = (isUp: boolean) => (isUp ? 'ok' : 'down');

export function registerHealthRoutes(app: FastifyInstance, checks: HealthChecks): void {
  app.withTypeProvider<ZodTypeProvider>().get(
    '/health',
    {
      config: { rateLimit: false },
      schema: { tags: ['operational'], summary: 'Saúde da API', response: healthResponse },
    },
    async (_request, reply) => {
      const [isDatabaseUp, isRedisUp] = await Promise.all([
        checks.database().catch(() => false),
        checks.redis().catch(() => false),
      ]);

      if (isDatabaseUp && isRedisUp) return reply.code(200).send({ status: 'ok' as const });

      return reply.code(503).send({
        status: 'degraded' as const,
        checks: { database: toStatus(isDatabaseUp), redis: toStatus(isRedisUp) },
      });
    },
  );
}
