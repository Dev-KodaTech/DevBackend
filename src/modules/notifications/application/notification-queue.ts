import type { Unexpected } from '../../../shared/application/app-error.js';
import type { Result } from '../../../shared/domain/result.js';

type JobBase = {
  readonly operationId: string;
  readonly accountId: string;
  readonly email: string;
  readonly name: string;
  /** ISO 8601 em UTC. */
  readonly occurredAt: string;
  readonly requestId: string;
};

/** Payloads de contracts/jobs.md; valores monetários e de BTC sempre como string decimal. */
export type NotificationJob =
  | {
      readonly name: 'deposit-confirmation';
      readonly data: JobBase & { readonly amount: string };
    }
  | {
      readonly name: 'purchase-confirmation';
      readonly data: JobBase & {
        readonly amountInvested: string;
        readonly btcAmount: string;
        readonly price: string;
      };
    }
  | {
      readonly name: 'redemption-confirmation';
      readonly data: JobBase & { readonly amountRedeemed: string; readonly btcSold: string };
    };

export type NotificationJobName = NotificationJob['name'];

export interface NotificationQueue {
  enqueue(job: NotificationJob): Promise<Result<void, Unexpected>>;
}
