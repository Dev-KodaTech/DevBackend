import { Link as RouterLink, useLocation, useNavigate } from '@tanstack/react-router';
import { navigation } from '../../i18n/messages';
import { Menu, MenuItem } from '../ui/menu';

const NAV_LINK =
  'flex min-h-10 items-center rounded-lg px-3 text-sm font-medium text-muted hover:bg-surface hover:text-foreground aria-[current=page]:bg-divider/60 aria-[current=page]:font-semibold aria-[current=page]:text-foreground';

/** Links horizontais a partir de 768 px; abaixo, menu compacto com os mesmos 7 itens. */
export function MainNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav aria-label={navigation.label}>
      <ul className="hidden flex-wrap gap-1 md:flex">
        {navigation.items.map((item) => (
          <li key={item.to}>
            <RouterLink to={item.to} activeOptions={{ exact: true }} className={NAV_LINK}>
              {item.label}
            </RouterLink>
          </li>
        ))}
      </ul>
      <div className="md:hidden">
        <Menu label={navigation.menu}>
          {navigation.items.map((item) => (
            <MenuItem
              key={item.to}
              id={item.to}
              textValue={item.label}
              onAction={() => {
                void navigate({ to: item.to });
              }}
            >
              {pathname === item.to ? <strong>{item.label}</strong> : item.label}
            </MenuItem>
          ))}
        </Menu>
      </div>
    </nav>
  );
}
