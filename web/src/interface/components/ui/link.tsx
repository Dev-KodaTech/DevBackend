import { createLink, type LinkComponent } from '@tanstack/react-router';
import { forwardRef, type AnchorHTMLAttributes } from 'react';
import { cx } from './class-names';

const StyledAnchor = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement>>(
  function StyledAnchor({ className, children, ...props }, ref) {
    return (
      <a
        ref={ref}
        {...props}
        className={cx(
          'rounded-sm text-(--color-current) underline-offset-4 hover:underline aria-[current=page]:font-semibold',
          className,
        )}
      >
        {children}
      </a>
    );
  },
);

const RouterLink = createLink(StyledAnchor);

/** Link do roteador; o ativo recebe `aria-current="page"` (TanStack Router). */
export const Link: LinkComponent<typeof StyledAnchor> = (props) => <RouterLink {...props} />;
