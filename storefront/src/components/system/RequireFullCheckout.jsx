import { Navigate, Outlet } from 'react-router-dom';
import useSettings from '@/hooks/useSettings';

/**
 * Guards the full /cart and /checkout pages. When "Full cart and checkout pages" is switched off in
 * Admin > Settings, visitors are sent to the shop and check out through the quick-checkout drawer.
 */
export default function RequireFullCheckout() {
  const { settings } = useSettings();
  return settings.checkout.fullEnabled ? <Outlet /> : <Navigate to="/shop" replace />;
}
