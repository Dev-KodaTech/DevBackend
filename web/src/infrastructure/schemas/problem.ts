import { z } from 'zod';

/** RFC 9457, idêntico ao do backend; campos extras são preservados. */
export const problemDetails = z
  .object({
    type: z.string(),
    title: z.string(),
    status: z.int(),
    detail: z.string().optional(),
    instance: z.string(),
    requestId: z.string(),
    errors: z.array(z.object({ field: z.string(), message: z.string() })).optional(),
  })
  .loose();

export type ProblemDetails = z.infer<typeof problemDetails>;
