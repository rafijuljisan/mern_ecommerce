import { NavLink } from 'react-router-dom';
import { House, ShoppingBag, Store, User } from 'lucide-react';
import { ACCOUNT_PATH, CART_PATH } from '@/config/navigation';
import useCart from '@/hooks/useCart';
import useQuickCheckout from '@/hooks/useQuickCheckout';
import useSettings from '@/hooks/useSettings';

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/shop', label: 'Shop', icon: Store },
  { to: CART_PATH, label: 'Cart', icon: ShoppingBag },
  { to: ACCOUNT_PATH, label: 'Account', icon: User },
];

/** Thumb-reach navigation for phones. */
export default function BottomBar() {
  const { count } = useCart();
  const { settings } = useSettings();
  const { openQuick } = useQuickCheckout();

  return (
    <nav className="sf-bottombar md:hidden" aria-label="Quick navigation">
      {TABS.map(({ to, label, icon: Icon, end }) => {
        const content = (
          <>
            <span className="relative inline-flex">
              <Icon className="size-5" aria-hidden="true" />
              {to === CART_PATH && count > 0 && (
                <span className="sf-count" aria-hidden="true">
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </span>
            {label}
          </>
        );

        // Full checkout off: the Cart tab opens the quick-checkout drawer instead of a page that does not exist.
        if (to === CART_PATH && !settings.checkout.fullEnabled) {
          return (
            <button key={to} type="button" className="sf-tab" onClick={() => openQuick('cart')}>
              {content}
            </button>
          );
        }

        return (
          <NavLink key={to} to={to} end={end} className="sf-tab">
            {content}
          </NavLink>
        );
      })}
    </nav>
  );
}