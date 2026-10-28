import { Worker, type ConnectionOptions, type Job, type Queue } from 'bullmq';
import type { Logger } from 'pino';

import type { PurgeOldQuotes } from '../application/purge-old-quotes.js';
import type { RecordQuoteSnapshot } from '../application/record-quote-snapshot.js';

export const QUOTES_QUEUE = 'quotes';
const RECORD_SNAPSHOT_JOB = 'record-quote-snapshot';
const PURGE_JOB = 'purge-old-quotes';

/**
 * Registra os jobs agendados de cotação (contracts/jobs.md). `upsertJobScheduler` é idempotente:
 * várias réplicas do worker mantêm um único scheduler por id.
 */
export async function registerQuoteSchedulers(queue: Queue): Promise<void> {
  await queue.upsertJobScheduler(
    'quote-snapshot',
    { pattern: '*/10 * * * *', tz: 'UTC' },
    {
      name: RECORD_SNAPSHOT_JOB,
      opts: { attempts: 3, backoff: { type: 'fixed', delay: 20_000 } },
    },
  );
  await queue.upsertJobScheduler(
    'quote-purge',
    { pattern: '15 3 * * *', tz: 'America/Sao_Paulo' },
    {
      name: PURGE_JOB,
      opts: { attempts: 5, backoff: { type: 'exponential', delay: 60_000 } },
    },
  );
}

export type QuoteWorkerDependencies = {
  connection: ConnectionOptions;
  recordQuoteSnapshot: RecordQuoteSnapshot;
  purgeOldQuotes: PurgeOldQuotes;
  logger: Logger;
};

/** Instante agendado pelo scheduler (`prevMillis`); é preservado nas novas tentativas. */
function scheduledAtOf(job: Job): Date {
  return new Date(job.opts.prevMillis ?? job.timestamp);
}

/** Consome a fila `quotes`; `err` do caso de uso vira exceção para o BullMQ refazer. */
export function createQuoteWorker(deps: QuoteWorkerDependencies): Worker {
  const worker = new Worker(
    QUOTES_QUEUE,
    async (job) => {
      const log = deps.logger.child({ jobId: job.id, job: job.name });

      if (job.name === RECORD_SNAPSHOT_JOB) {
        const result = await deps.recordQuoteSnapshot.execute(scheduledAtOf(job));
        if (!result.isOk) {
          log.warn(
            { error: result.error.kind, attempt: job.attemptsMade + 1 },
            'Falha ao gravar o snapshot de cotação',
          );
          throw new Error(`Falha ao gravar o snapshot: ${result.error.kind}`);
        }
        log.info({ slotAt: result.value.slotAt.toISOString() }, 'Snapshot de cotação gravado');
        return;
      }

      if (job.name === PURGE_JOB) {
        const result = await deps.purgeOldQuotes.execute();
        if (!result.isOk) throw new Error(`Falha no expurgo: ${result.error.kind}`);
        return;
      }

      throw new Error(`Job desconhecido: ${job.name}`);
    },
    { connection: deps.connection },
  );

  worker.on('failed', (job, error) => {
    if (job === undefined || job.attemptsMade < (job.opts.attempts ?? 1)) return;
    const log = deps.logger.child({ jobId: job.id, job: job.name });
    if (job.name === RECORD_SNAPSHOT_JOB) {
      // O slot fica vazio e é omitido no histórico.
      log.warn(
        { err: error, attempts: job.attemptsMade, slotAt: scheduledAtOf(job).toISOString() },
        'Snapshot de cotação descartado após a última tentativa',
      );
    } else {
      log.error(
        { err: error, attempts: job.attemptsMade },
        'Job de cotação falhou definitivamente',
      );
    }
  });
  worker.on('error', (error) => {
    deps.logger.error({ err: error }, 'Erro no worker de cotações');
  });

  return worker;
}
