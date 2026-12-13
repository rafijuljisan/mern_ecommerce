import { NavLink } from 'react-router-dom';
import { House, ShoppingBag, Store, User } from 'lucide-react';
import { ACCOUNT_PATH, CART_PATH } from '@/config/navigation';

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/shop', label: 'Shop', icon: Store },
  { to: CART_PATH, label: 'Cart', icon: ShoppingBag },
  { to: ACCOUNT_PATH, label: 'Account', icon: User },
];

/** Thumb-reach navigation for phones. */
export default function BottomBar() {
  return (
    <nav className="sf-bottombar md:hidden" aria-label="Quick navigation">
      {TABS.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className="sf-tab">
          <Icon className="size-5" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}