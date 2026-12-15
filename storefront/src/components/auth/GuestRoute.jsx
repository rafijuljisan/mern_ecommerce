import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import PageSpinner from '@/components/ui/PageSpinner';
import useAuth from '@/hooks/useAuth';
import { adminPortalUrl } from '@/lib/portal';
import { safeNext } from '@/lib/validators';

/**
 * Sign-in pages for guests only.
 * - A signed-in staff member (any role except customer) is sent to the admin panel.
 * - A signed-in customer goes to where they were headed, or to their account.
 */
export default function GuestRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  const adminUrl = status === 'authenticated' ? adminPortalUrl(user) : null;

  useEffect(() => {
    if (adminUrl) window.location.replace(adminUrl);
  }, [adminUrl]);

  if (status === 'loading') return <PageSpinner />;
  if (adminUrl) return <PageSpinner label="Opening the admin panel" />;
  if (status === 'authenticated') return <Navigate to={safeNext(location.state?.from)} replace />;

  return <Outlet />;
}