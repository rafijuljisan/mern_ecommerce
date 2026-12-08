import ForbiddenPage from '@/pages/ForbiddenPage';
import { useAuth } from '@/hooks/useAuth';

/** Renders its children only when the user holds `permission` (no permission = always allowed). */
export default function RequirePermission({ permission, children }) {
  const { can } = useAuth();

  if (permission && !can(permission)) return <ForbiddenPage />;

  return children;
}