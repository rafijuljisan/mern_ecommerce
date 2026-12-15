import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import NoAccessPage from '@/pages/NoAccessPage';
import { STOREFRONT_URL } from '@/config/app';
import { useAuth } from '@/hooks/useAuth';

/** Where a customer who ended up in the admin panel is sent: the server's answer, else the storefront account page. */
const customerHome = (user) => user?.portalUrl || `${STOREFRONT_URL.replace(/\/+$/, '')}/account`;

/**
 * Requires a signed-in staff member.
 * - Customers never see the admin panel: they are sent to the storefront.
 * - Staff without any permission yet see the "no access" page.
 */
export default function ProtectedRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  const isCustomer = status === 'authenticated' && user?.portal === 'customer';
  const customerUrl = isCustomer ? customerHome(user) : null;

  useEffect(() => {
    if (customerUrl) window.location.replace(customerUrl);
  }, [customerUrl]);

  if (status === 'loading' || isCustomer) return <FullScreenLoader />;

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!user.canAccessAdmin) return <NoAccessPage />;

  return <Outlet />;
}