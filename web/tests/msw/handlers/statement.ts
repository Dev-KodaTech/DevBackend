import { statementDefault } from '../fixtures';
import { json, route } from '../route';

const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const statementHandlers = [
  // Devolve o período pedido (como a API) sobre as movimentações padrão.
  route('GET /v1/statement', ({ request }) => {
    const params = new URL(request.url).searchParams;
    const from = params.get('from');
    const to = params.get('to');
    return json({
      ...statementDefault,
      ...(from !== null && CIVIL_DATE.test(from) ? { from } : {}),
      ...(to !== null && CIVIL_DATE.test(to) ? { to } : {}),
    });
  }),
];
