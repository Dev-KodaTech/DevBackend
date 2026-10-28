import { persistenceFailure, type PersistenceFailure } from '../../application/app-error.js';
import { Prisma } from '../../../generated/prisma/client.js';

/** Violação de unicidade; o adapter decide o que ela significa (ex.: e-mail já cadastrado). */
export type UniqueViolation = {
  readonly kind: 'UniqueViolation';
  readonly target: readonly string[];
};

/** Converte exceções do Prisma sem expor a mensagem da biblioteca. */
export function mapPrismaError(error: unknown): UniqueViolation | PersistenceFailure {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    return { kind: 'UniqueViolation', target: uniqueTarget(error.meta) };
  }
  return persistenceFailure();
}

function uniqueTarget(meta: Record<string, unknown> | undefined): readonly string[] {
  const target = meta?.['target'];
  if (Array.isArray(target)) return target.filter((field) => typeof field === 'string');
  if (typeof target === 'string') return [target];

  // Com driver adapters, a causa traz os campos ou só o índice (`<tabela>_<campos>_key`).
  const cause = (meta?.['driverAdapterError'] as { cause?: AdapterCause } | undefined)?.cause;
  const fields = cause?.constraint?.fields;
  if (Array.isArray(fields)) return fields.filter((field) => typeof field === 'string');

  const index = cause?.constraint?.index;
  if (typeof index !== 'string') return [];
  const prefix = typeof cause?.table === 'string' ? `${cause.table}_` : '';
  return [index.replace(prefix, '').replace(/_key$/, '')];
}

type AdapterCause = { table?: unknown; constraint?: { fields?: unknown; index?: unknown } };
