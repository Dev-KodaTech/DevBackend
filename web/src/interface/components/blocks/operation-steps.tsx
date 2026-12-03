import { Fragment } from 'react';
import { operation } from '../../i18n/messages';
import { cx } from '../ui/class-names';

export type OperationStep = 1 | 2 | 3;

const STEPS = [operation.steps.value, operation.steps.preview, operation.steps.done] as const;

/** Etapas Valor → Prévia → Confirmação; a atual leva `aria-current="step"`. */
export function OperationSteps({ label, current }: { label: string; current: OperationStep }) {
  return (
    <ol aria-label={label} className="flex flex-wrap items-center gap-2 text-sm">
      {STEPS.map((step, index) => {
        const number = index + 1;
        const isCurrent = number === current;
        const isDone = number < current;
        return (
          <Fragment key={step}>
            {index > 0 && <li aria-hidden="true" className="h-px w-6 bg-border" />}
            <li
              aria-current={isCurrent ? 'step' : undefined}
              className={cx(
                'flex items-center gap-2',
                isCurrent ? 'font-semibold text-foreground' : 'text-muted',
              )}
            >
              <span
                aria-hidden="true"
                className={cx(
                  'flex size-6 items-center justify-center rounded-full text-xs font-semibold',
                  isCurrent || isDone
                    ? 'bg-foreground text-background'
                    : 'border border-border text-muted',
                )}
              >
                {number}
              </span>
              {step}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
