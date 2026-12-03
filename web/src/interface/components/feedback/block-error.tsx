import type { ApiError } from '../../../application/api-error';
import {
  hasRetryAction,
  linkFor,
  messageFor,
  type ErrorContext,
} from '../../errors/api-error-messages';
import { actions } from '../../i18n/messages';
import { Alert } from '../ui/alert';
import { Button } from '../ui/button';
import { Link } from '../ui/link';

export interface BlockErrorProps {
  readonly error: ApiError;
  /** Nome do bloco no botão (ex.: "saldo", "posição"). */
  readonly blockName: string;
  readonly context?: ErrorContext;
  /** Refaz só a query deste bloco. */
  readonly onRetry?: () => void;
}

/** Falha de um bloco em pt-BR, sem detalhe técnico (SC-005), com "Tentar de novo" quando cabe. */
export function BlockError({ error, blockName, context, onRetry }: BlockErrorProps) {
  const link = linkFor(error.kind);
  return (
    <Alert tone="error">
      <p>{messageFor(error, context)}</p>
      {link !== null && <Link to={link.to}>{link.label}</Link>}
      {onRetry !== undefined && hasRetryAction(error.kind) && (
        <Button variant="secondary" className="self-start" onPress={onRetry}>
          {actions.retryBlock(blockName)}
        </Button>
      )}
    </Alert>
  );
}
