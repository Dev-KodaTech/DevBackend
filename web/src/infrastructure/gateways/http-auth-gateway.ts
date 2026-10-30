import type { AuthGateway } from '../../application/ports';
import { mapResult } from '../../domain/result';
import type { HttpClient } from '../http/http-client';
import { loginResponse, registerResponse } from '../schemas';

export const createAuthGateway = (http: HttpClient): AuthGateway => ({
  register: (input) =>
    http.request({
      method: 'POST',
      path: '/accounts',
      body: { name: input.name, email: input.email, password: input.password },
      schema: registerResponse,
      expectedStatus: 201,
      auth: false,
    }),

  login: async (input) =>
    mapResult(
      await http.request({
        method: 'POST',
        path: '/auth/login',
        body: { email: input.email, password: input.password },
        schema: loginResponse,
        expectedStatus: 200,
        auth: false,
      }),
      ({ accessToken, expiresIn }) => ({ token: accessToken, expiresInSeconds: expiresIn }),
    ),
});
