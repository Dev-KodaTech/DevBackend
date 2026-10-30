import type { StatementGateway } from '../../application/ports';
import type { HttpClient } from '../http/http-client';
import { statementResponse } from '../schemas';

export const createStatementGateway = (http: HttpClient): StatementGateway => ({
  list: ({ from, to }) =>
    http.request({
      method: 'GET',
      path: '/statement',
      query: { from, to },
      schema: statementResponse,
      expectedStatus: 200,
      auth: true,
    }),
});
