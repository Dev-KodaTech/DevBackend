import { z } from 'zod';

/** Corpo RFC 9457 publicado por `sendProblem` (contracts/http-api.md › Erros). */
export const problemDetails = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.number().int(),
    detail: z.string().optional(),
    instance: z.string(),
    requestId: z.string(),
    errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  })
  .loose();

const DESCRIPTIONS = {
  400: 'Requisição inválida',
  401: 'Não autenticado',
  409: 'Conflito',
  422: 'Regra de negócio violada',
  429: 'Limite de requisições excedido',
  500: 'Erro interno',
  503: 'Serviço temporariamente indisponível',
} as const;

export type ProblemStatus = keyof typeof DESCRIPTIONS;

type ProblemResponse = {
  description: string;
  content: { 'application/problem+json': { schema: typeof problemDetails } };
};

/**
 * Respostas de erro da rota em `application/problem+json`, sempre com `429` e `500`, que toda
 * rota de negócio pode devolver.
 */
export function problemResponses(
  ...statuses: ProblemStatus[]
): Partial<Record<ProblemStatus, ProblemResponse>> {
  const all = new Set<ProblemStatus>([...statuses, 429, 500]);
  return Object.fromEntries(
    [...all].map((status) => [
      status,
      {
        description: DESCRIPTIONS[status],
        content: { 'application/problem+json': { schema: problemDetails } },
      },
    ]),
  );
}
