import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import PageSpinner from '@/components/ui/PageSpinner';
import useAuth from '@/hooks/useAuth';
import { adminPortalUrl } from '@/lib/portal';

/**
 * Wraps the pages that need a signed-in customer.
 * - Guests are sent to /login and come back afterwards.
 * - Staff (any role except customer) are sent to the admin panel, never to the customer account.
 */
export default function RequireAuth() {
  const { status, user } = useAuth();
  const location = useLocation();

  const adminUrl = status === 'authenticated' ? adminPortalUrl(user) : null;

  useEffect(() => {
    if (adminUrl) window.location.replace(adminUrl);
  }, [adminUrl]);

  if (status === 'loading') return <PageSpinner />;
  if (adminUrl) return <PageSpinner label="Opening the admin panel" />;

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  return <Outlet />;
}