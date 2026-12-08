import { Navigate } from 'react-router-dom';
import { findFirstAllowedPath } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import ForbiddenPage from '@/pages/ForbiddenPage';

/** "/" sends each user to the first page they are allowed to open (Laravel's smart /dashboard redirect). */
export default function HomeRedirect() {
  const { can } = useAuth();
  const target = findFirstAllowedPath(can);

  if (!target) return <ForbiddenPage />;

  return <Navigate to={target} replace />;
}