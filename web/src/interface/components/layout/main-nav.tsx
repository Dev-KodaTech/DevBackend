import { useLocation, useNavigate } from '@tanstack/react-router';
import { navigation } from '../../i18n/messages';
import { Link, Menu, MenuItem } from '../ui';

/** Links horizontais a partir de 768 px; abaixo, menu compacto com os mesmos 7 itens. */
export function MainNav() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <nav aria-label={navigation.label}>
      <ul className="hidden gap-4 md:flex">
        {navigation.items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} activeOptions={{ exact: true }}>
              {item.label}
            </Link>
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
