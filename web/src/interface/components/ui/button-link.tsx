import { createLink, type LinkComponent } from '@tanstack/react-router';
import { forwardRef, type AnchorHTMLAttributes } from 'react';
import { cx } from './class-names';

export type ButtonLinkVariant = 'primary' | 'secondary';

const VARIANTS: Record<ButtonLinkVariant, string> = {
  primary: 'bg-primary text-on-primary hover:bg-primary-hover',
  secondary: 'border border-border bg-background text-foreground shadow-xs hover:bg-surface',
};

interface StyledAnchorProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  readonly variant?: ButtonLinkVariant;
}

const StyledAnchor = forwardRef<HTMLAnchorElement, StyledAnchorProps>(function StyledAnchor(
  { variant = 'primary', className, children, ...props },
  ref,
) {
  return (
    <a
      ref={ref}
      {...props}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold',
        VARIANTS[variant],
        className,
      )}
    >
      {children}
    </a>
  );
});

const RouterLink = createLink(StyledAnchor);

/** Link do roteador com aparência de botão (atalhos de ação). */
export const ButtonLink: LinkComponent<typeof StyledAnchor> = (props) => <RouterLink {...props} />;
