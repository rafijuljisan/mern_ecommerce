import { Navigate, Route, Routes } from 'react-router-dom';
import GuestRoute from '@/components/auth/GuestRoute';
import HomeRedirect from '@/components/auth/HomeRedirect';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import RequirePermission from '@/components/auth/RequirePermission';
import AdminLayout from '@/components/layout/AdminLayout';
import { ALL_ROUTES } from '@/config/navigation';
import LoginPage from '@/pages/auth/LoginPage';
import RegisterPage from '@/pages/auth/RegisterPage';
import ComingSoonPage from '@/pages/ComingSoonPage';
import DashboardPage from '@/pages/DashboardPage';
import SettingsPage from '@/pages/SettingsPage';

// Every sidebar page that is not migrated yet gets a permission-guarded placeholder.
// Replace an entry by adding a real <Route> for the same path above the placeholders.
const MIGRATED = new Set(['/dashboard', '/settings']);
const placeholders = ALL_ROUTES.filter((route) => !MIGRATED.has(route.to));

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route index element={<HomeRedirect />} />

          <Route
            path="dashboard"
            element={
              <RequirePermission permission="dashboard.view">
                <DashboardPage />
              </RequirePermission>
            }
          />

          <Route
            path="settings"
            element={
              <RequirePermission permission="settings.view">
                <SettingsPage />
              </RequirePermission>
            }
          />

          {placeholders.map((route) => (
            <Route
              key={route.to}
              path={route.to.slice(1)}
              element={
                <RequirePermission permission={route.can}>
                  <ComingSoonPage title={route.label} />
                </RequirePermission>
              }
            />
          ))}
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}