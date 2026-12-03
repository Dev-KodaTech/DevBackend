import { useSearch } from '@tanstack/react-router';
import { verifyOperation } from '../../i18n/messages';
import { Alert } from '../ui/alert';

/**
 * Orientação após login quando a sessão expirou com uma operação financeira sem resposta
 * (`?notice=verify-operation`): o resultado é desconhecido e não houve reenvio.
 */
export function VerifyOperationNotice() {
  const { notice } = useSearch({ strict: false });
  if (notice !== 'verify-operation') return null;
  return (
    <Alert tone="info">
      <p>{verifyOperation}</p>
    </Alert>
  );
}
