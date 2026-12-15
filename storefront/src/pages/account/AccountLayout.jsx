import { Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, LogOut, MapPin, Package, ShieldCheck, ShieldEllipsis, User } from 'lucide-react';
import { ADDRESSES_KEY, ORDERS_KEY, WISHLIST_KEY, fetchAddresses, fetchOrders, fetchWishlist } from '@/api/account';
import AccountNav from '@/components/account/AccountNav';
import UserAvatar from '@/components/account/UserAvatar';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import LoadingButton from '@/components/ui/LoadingButton';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';

// Where the admin panel lives, for staff who sign in here. Leave VITE_ADMIN_URL empty to hide the link.
const ADMIN_URL = (import.meta.env.VITE_ADMIN_URL || '').replace(/\/+$/, '');

/** Frame of every /account page: who is signed in, the section menu, and the page itself. */
export default function AccountLayout() {
  usePageTitle('My account');
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // The same queries the pages use, so the menu counts cost nothing extra.
  const orders = useQuery({ queryKey: ORDERS_KEY, queryFn: fetchOrders });
  const addresses = useQuery({ queryKey: ADDRESSES_KEY, queryFn: fetchAddresses });
  const wishlist = useQuery({ queryKey: WISHLIST_KEY, queryFn: fetchWishlist });

  const savedCount = wishlist.data?.length ?? 0;

  const items = [
    { to: '/account/orders', label: 'Orders', icon: Package, count: orders.data?.length },
    { to: '/account/profile', label: 'Profile', icon: User },
    { to: '/account/addresses', label: 'Addresses', icon: MapPin, count: addresses.data?.length },
    // Customers cannot add products from the storefront yet, so the tab only shows for lists that already have items.
    ...(savedCount > 0 ? [{ to: '/account/wishlist', label: 'Wishlist', icon: Heart, count: savedCount }] : []),
    { to: '/account/security', label: 'Security', icon: ShieldCheck },
  ];

  const signOut = () => {
    // Leave first, so the page does not bounce through /login on its way out.
    navigate('/', { replace: true });
    logout();
  };

  return (
    <div className="sf-container pb-12 pt-5 sm:pt-8">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My account' }]} />

      <header className="sf-panel mb-6 flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <UserAvatar user={user} />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-xl sm:text-2xl">{user.name}</h1>
          <p className="truncate text-sm text-ink-soft">{user.email}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.canAccessAdmin && ADMIN_URL && (
            <a href={ADMIN_URL} className="sf-btn sf-btn--ghost sf-btn--sm">
              <ShieldEllipsis className="size-4" aria-hidden="true" />
              Admin panel
            </a>
          )}
          <LoadingButton variant="ghost" size="sm" onClick={signOut}>
            <LogOut className="size-4" aria-hidden="true" />
            Sign out
          </LoadingButton>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[14rem_minmax(0,1fr)] lg:items-start">
        <AccountNav items={items} />
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
