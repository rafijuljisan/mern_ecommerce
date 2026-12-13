import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Search, ShoppingBag, User } from 'lucide-react';
import CategoryNav from '@/components/layout/CategoryNav';
import Logo from '@/components/layout/Logo';
import SearchBox from '@/components/search/SearchBox';
import SearchSheet from '@/components/search/SearchSheet';
import { ACCOUNT_PATH, CART_PATH } from '@/config/navigation';
import useScrollState from '@/hooks/useScrollState';
import { cn } from '@/lib/utils';

function Action({ to, icon: Icon, label }) {
  return (
    <Link to={to} className="sf-action" aria-label={label}>
      <Icon className="size-5" aria-hidden="true" />
      <span className="hidden lg:inline">{label}</span>
    </Link>
  );
}

export default function Header({ onOpenMenu }) {
  const { scrolled, hidden } = useScrollState();
  const [searchOpen, setSearchOpen] = useState(false);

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
            <Action to={CART_PATH} icon={ShoppingBag} label="Cart" />
          </div>
        </div>

        <CategoryNav />
        <span className="sf-progress" aria-hidden="true" />
      </header>

      {searchOpen && <SearchSheet onClose={() => setSearchOpen(false)} />}
    </>
  );
}