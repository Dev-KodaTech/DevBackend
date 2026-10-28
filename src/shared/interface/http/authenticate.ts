import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

import type { AuthenticateAccount } from '../../../modules/accounts/application/authenticate-account.js';
import { unauthenticated } from '../../application/app-error.js';
import { sendProblem } from './problem-details.js';

export type AuthenticateHook = (
  request: FastifyRequest,
  reply: FastifyReply,
) => Promise<FastifyReply | undefined>;

declare module 'fastify' {
  interface FastifyRequest {
    /** Conta autenticada; definida pelo hook `authenticate`. */
    accountId: string;
  }

  interface FastifyInstance {
    /** Hook `onRequest` das rotas protegidas: JWT válido de uma conta existente. */
    authenticate: AuthenticateHook;
  }
}

/** Decora `app.authenticate` na raiz para que qualquer escopo possa usá-lo. */
export function registerAuthenticate(
  app: FastifyInstance,
  authenticateAccount: AuthenticateAccount,
): void {
  app.decorateRequest('accountId', '');
  app.decorate('authenticate', async (request: FastifyRequest, reply: FastifyReply) => {
    let subject: unknown;
    try {
      subject = (await request.jwtVerify<{ sub?: unknown }>()).sub;
    } catch {
      return sendProblem(reply, request, unauthenticated());
    }
    if (typeof subject !== 'string') return sendProblem(reply, request, unauthenticated());

    const authenticated = await authenticateAccount.execute(subject);
    if (!authenticated.isOk) return sendProblem(reply, request, authenticated.error);

    request.accountId = authenticated.value;
    return undefined;
  });
}
