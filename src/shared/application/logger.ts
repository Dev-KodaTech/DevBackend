/** Porta mínima de log para a aplicação; o logger do pino/Fastify a satisfaz estruturalmente. */
export interface Logger {
  error(fields: Record<string, unknown>, message: string): void;
}
