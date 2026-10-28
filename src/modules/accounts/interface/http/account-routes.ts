import type { FastifyInstance } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';

import { sendProblem } from '../../../../shared/interface/http/problem-details.js';
import { problemResponses } from '../../../../shared/interface/http/schemas/problem-responses.js';
import type { Login } from '../../application/login.js';
import type { RegisterAccount } from '../../application/register-account.js';
import {
  loginBody,
  loginResponse,
  registerAccountBody,
  registerAccountResponse,
} from './account-schemas.js';

export type AccountRoutesDependencies = {
  registerAccount: RegisterAccount;
  login: Login;
  /** Limite rígido de cadastro/login, em requisições por minuto por IP. */
  authRateLimitPerMinute: number;
};

export function registerAccountRoutes(app: FastifyInstance, deps: AccountRoutesDependencies): void {
  const rateLimit = { max: deps.authRateLimitPerMinute, timeWindow: '1 minute' };
  const routes = app.withTypeProvider<ZodTypeProvider>();

  routes.post(
    '/v1/accounts',
    {
      config: { rateLimit },
      schema: {
        tags: ['accounts'],
        summary: 'Cadastro de conta',
        body: registerAccountBody,
        response: { 201: registerAccountResponse, ...problemResponses(400, 409) },
      },
    },
    async (request, reply) => {
      const result = await deps.registerAccount.execute(request.body);
      if (!result.isOk) return sendProblem(reply, request, result.error);

      const { id, name, email, createdAt } = result.value;
      return reply.code(201).send({ id, name, email, createdAt: createdAt.toISOString() });
    },
  );

  routes.post(
    '/v1/auth/login',
    {
      config: { rateLimit },
      schema: {
        tags: ['accounts'],
        summary: 'Login',
        body: loginBody,
        response: { 200: loginResponse, ...problemResponses(400, 401) },
      },
    },
    async (request, reply) => {
      const result = await deps.login.execute(request.body);
      if (!result.isOk) return sendProblem(reply, request, result.error);

      return reply.code(200).send(result.value);
    },
  );
}
