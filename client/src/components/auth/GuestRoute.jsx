import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import { useAuth } from '@/hooks/useAuth';

/** Login / register pages: signed-in users are sent back to where they came from. */
export default function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader />;

  if (status === 'authenticated') {
    const from = location.state?.from;
    const target = from ? `${from.pathname}${from.search ?? ''}${from.hash ?? ''}` : '/';
    return <Navigate to={target} replace />;
  }

  return <Outlet />;
}