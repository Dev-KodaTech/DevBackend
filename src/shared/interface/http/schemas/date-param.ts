import { z } from 'zod';

/** Data civil opcional (`YYYY-MM-DD`), interpretada em America/Sao_Paulo. */
export const dateParam = z.iso.date().optional();
