import { Navigate, Outlet, useLocation } from 'react-router-dom';
import FullScreenLoader from '@/components/ui/FullScreenLoader';
import NoAccessPage from '@/pages/NoAccessPage';
import { useAuth } from '@/hooks/useAuth';

/** Requires a signed-in user who may enter the admin area (super admin or any permission). */
export default function ProtectedRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader />;

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (!user.canAccessAdmin) return <NoAccessPage />;

  return <Outlet />;
}