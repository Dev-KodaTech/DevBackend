import type { ProtectedPath } from '../../router/protected-paths';
import { Link } from '../ui';

export interface EmptyStateProps {
  readonly message: string;
  readonly link?: { readonly to: ProtectedPath; readonly label: string };
}

export function EmptyState({ message, link }: EmptyStateProps) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-divider p-4 text-muted">
      <p>{message}</p>
      {link !== undefined && <Link to={link.to}>{link.label}</Link>}
    </div>
  );
}
