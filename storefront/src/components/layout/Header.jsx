import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User } from 'lucide-react';
import CategoryNav from '@/components/layout/CategoryNav';
import Logo from '@/components/layout/Logo';
import SearchBox from '@/components/search/SearchBox';
import SearchSheet from '@/components/search/SearchSheet';
import { ACCOUNT_PATH, CART_PATH } from '@/config/navigation';
import useCart from '@/hooks/useCart';
import useQuickCheckout from '@/hooks/useQuickCheckout';
import useScrollState from '@/hooks/useScrollState';
import useSettings from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

/** A link, or a button when `onClick` is given (the cart opens the quick-checkout drawer when full checkout is off). */
function Action({ to, icon: Icon, label, badge = 0, onClick }) {
  const label_ = badge > 0 ? `${label}, ${badge} items` : label;
  const content = (
    <>
      <span className="relative inline-flex">
        <Icon className="size-5" aria-hidden="true" />
        {badge > 0 && (
          <span className="sf-count" aria-hidden="true">
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </span>
      <span className="hidden lg:inline">{label}</span>
    </>
  );

  return onClick ? (
    <button type="button" onClick={onClick} className="sf-action" aria-label={label_}>
      {content}
    </button>
  ) : (
    <Link to={to} className="sf-action" aria-label={label_}>
      {content}
    </Link>
  );
}

export default function Header({ onOpenMenu }) {
  const { scrolled, hidden } = useScrollState();
  const [searchOpen, setSearchOpen] = useState(false);
  const { count } = useCart();
  const { settings } = useSettings();
  const { openQuick } = useQuickCheckout();

  return (
    <>
      <header className={cn('sf-header sf-chrome', scrolled && 'is-scrolled', hidden && 'is-hidden')}>
        <div className="sf-header__bar sf-container">
          <button type="button" onClick={onOpenMenu} className="sf-action -ml-2 md:hidden" aria-label="Open menu">
            <Menu className="size-5" aria-hidden="true" />
          </button>

          <Logo className="mr-auto md:mr-0" />

          <div className="mx-auto hidden w-full max-w-xl flex-1 md:block">
            <SearchBox />
          </div>

          <div className="flex items-center gap-0.5 md:ml-0">
            <button type="button" onClick={() => setSearchOpen(true)} className="sf-action md:hidden" aria-label="Search">
              <Search className="size-5" aria-hidden="true" />
            </button>
            <Action to={ACCOUNT_PATH} icon={User} label="Account" />
            <Action
              to={CART_PATH}
              icon={ShoppingBag}
              label="Cart"
              badge={count}
              onClick={settings.checkout.fullEnabled ? undefined : () => openQuick('cart')}
            />
          </div>
        </div>

        <CategoryNav />
        <span className="sf-progress" aria-hidden="true" />
      </header>

      {searchOpen && <SearchSheet onClose={() => setSearchOpen(false)} />}
    </>
  );
}