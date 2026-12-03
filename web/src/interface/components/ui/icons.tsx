import type { ReactNode } from 'react';
import { cx } from './class-names';

/** Ícones de traço, sempre decorativos: o texto ao lado (ou `aria-label`) carrega o sentido. */
function Icon({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cx('size-4 shrink-0', className)}
    >
      {children}
    </svg>
  );
}

interface IconProps {
  readonly className?: string | undefined;
}

export const LogoutIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </Icon>
);

export const RefreshIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 3v6h-6" />
  </Icon>
);

/** Entrada de dinheiro (depósito). */
export const ArrowInIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M17 7L7 17" />
    <path d="M17 17H7V7" />
  </Icon>
);

/** Saída de dinheiro (resgate). */
export const ArrowOutIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M7 17L17 7" />
    <path d="M7 7h10v10" />
  </Icon>
);

export const RepeatIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M17 1l4 4-4 4" />
    <path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <path d="M7 23l-4-4 4-4" />
    <path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </Icon>
);

export const BitcoinIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M7 5h7a3.5 3.5 0 0 1 0 7H7z" />
    <path d="M7 12h8a3.5 3.5 0 0 1 0 7H7z" />
    <path d="M10 3v2M14 3v2M10 19v2M14 19v2" />
  </Icon>
);

export const ChartIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M3 3v18h18" />
    <path d="M7 15l4-4 3 3 5-6" />
  </Icon>
);

export const CheckIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <path d="M20 6L9 17l-5-5" />
  </Icon>
);

export const InfoIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </Icon>
);

export const MailIcon = ({ className }: IconProps) => (
  <Icon className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </Icon>
);
