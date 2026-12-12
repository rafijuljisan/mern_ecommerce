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
import OrdersPage from '@/pages/orders/OrdersPage';
import OrderDetailPage from '@/pages/orders/OrderDetailPage';
import ConfirmationsPage from '@/pages/orders/ConfirmationsPage';
import ProductsPage from '@/pages/products/ProductsPage';
import ProductFormPage from '@/pages/products/ProductFormPage';
import ActivityLogPage from '@/pages/ActivityLogPage';
import FraudListsPage from '@/pages/FraudListsPage';
import ConversionEventsPage from '@/pages/ConversionEventsPage';
import StockIncidentsPage from '@/pages/StockIncidentsPage';
import IncompleteOrdersPage from '@/pages/orders/IncompleteOrdersPage';
import OrderCreatePage from '@/pages/orders/OrderCreatePage';
import CategoriesPage from '@/pages/categories/CategoriesPage';
import CouponsPage from '@/pages/coupons/CouponsPage';
import BannersPage from '@/pages/banners/BannersPage';
import ShippingZonesPage from '@/pages/shipping/ShippingZonesPage';
import RolesPage from '@/pages/roles/RolesPage';
import StaffPage from '@/pages/staff/StaffPage';
import ChatPage from '@/pages/chat/ChatPage';
import AnalyticsPage from '@/pages/analytics/AnalyticsPage';
import SetPasswordPage from '@/pages/auth/SetPasswordPage';
import CustomersPage from '@/pages/customers/CustomersPage';
import CustomerDetailPage from '@/pages/customers/CustomerDetailPage';
import LoginAttemptsPage from '@/pages/security/LoginAttemptsPage';
import ProfilePage from '@/pages/ProfilePage';
import ReviewsPage from '@/pages/reviews/ReviewsPage';
import FaqLibraryPage from '@/pages/faq/FaqLibraryPage';

// Every sidebar page that is not migrated yet gets a permission-guarded placeholder.
// Replace an entry by adding a real <Route> for the same path above the placeholders.
const MIGRATED = new Set([
  '/dashboard',
  '/settings',
  '/orders',
  '/order-confirmations',
  '/products',
  '/products/new',
  '/activity-log',
  '/fraud-lists',
  '/facebook-events',
  '/stock-incidents',
  '/orders/new',
  '/incomplete-orders',
  '/categories',
  '/coupons',
  '/banners',
  '/shipping-zones',
  '/staff',
  '/roles',
  '/customers',
  '/login-attempts',
  '/chat',
  '/analytics',
  '/reviews',
  '/faq-library',
]);
const placeholders = ALL_ROUTES.filter((route) => !MIGRATED.has(route.to));

export default function App() {
  return (
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* One-time password links work whether or not someone is signed in. */}
      <Route path="/set-password/:token" element={<SetPasswordPage />} />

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

          <Route
            path="orders"
            element={
              <RequirePermission permission="orders.view">
                <OrdersPage />
              </RequirePermission>
            }
          />
          <Route
            path="orders/new"
            element={
              <RequirePermission permission="orders.edit">
                <OrderCreatePage />
              </RequirePermission>
            }
          />
          <Route
            path="incomplete-orders"
            element={
              <RequirePermission permission="orders.view">
                <IncompleteOrdersPage />
              </RequirePermission>
            }
          />
          <Route
            path="orders/:id"
            element={
              <RequirePermission permission="orders.view">
                <OrderDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="products"
            element={
              <RequirePermission permission="products.view">
                <ProductsPage />
              </RequirePermission>
            }
          />
          <Route
            path="products/new"
            element={
              <RequirePermission permission="products.create">
                <ProductFormPage />
              </RequirePermission>
            }
          />
          <Route
            path="products/:id/edit"
            element={
              <RequirePermission permission="products.edit">
                <ProductFormPage />
              </RequirePermission>
            }
          />
          <Route
            path="order-confirmations"
            element={
              <RequirePermission permission="orders.confirmations">
                <ConfirmationsPage />
              </RequirePermission>
            }
          />

          <Route
            path="categories"
            element={
              <RequirePermission permission="categories.view">
                <CategoriesPage />
              </RequirePermission>
            }
          />

          <Route
            path="coupons"
            element={
              <RequirePermission permission="coupons.view">
                <CouponsPage />
              </RequirePermission>
            }
          />
          <Route
            path="banners"
            element={
              <RequirePermission permission="banners.view">
                <BannersPage />
              </RequirePermission>
            }
          />
          <Route
            path="shipping-zones"
            element={
              <RequirePermission permission="shipping-zone.view">
                <ShippingZonesPage />
              </RequirePermission>
            }
          />

          <Route
            path="staff"
            element={
              <RequirePermission permission="settings.view">
                <StaffPage />
              </RequirePermission>
            }
          />
          <Route
            path="roles"
            element={
              <RequirePermission permission="roles.view">
                <RolesPage />
              </RequirePermission>
            }
          />
          <Route
            path="customers"
            element={
              <RequirePermission permission="customers.view">
                <CustomersPage />
              </RequirePermission>
            }
          />
          <Route
            path="customers/:id"
            element={
              <RequirePermission permission="customers.view">
                <CustomerDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="login-attempts"
            element={
              <RequirePermission permission="settings.view">
                <LoginAttemptsPage />
              </RequirePermission>
            }
          />

          {/* Every signed-in user manages their own profile; no permission needed. */}
          <Route path="profile" element={<ProfilePage />} />

          <Route
            path="activity-log"
            element={
              <RequirePermission permission="settings.view">
                <ActivityLogPage />
              </RequirePermission>
            }
          />

          <Route
            path="fraud-lists"
            element={
              <RequirePermission permission="settings.view">
                <FraudListsPage />
              </RequirePermission>
            }
          />

          <Route
            path="chat"
            element={
              <RequirePermission permission="chat.view">
                <ChatPage />
              </RequirePermission>
            }
          />

          <Route
            path="facebook-events"
            element={
              <RequirePermission permission="dashboard.view">
                <ConversionEventsPage />
              </RequirePermission>
            }
          />

          <Route
            path="reviews"
            element={
              <RequirePermission permission="product-reviews.view">
                <ReviewsPage />
              </RequirePermission>
            }
          />
          <Route
            path="faq-library"
            element={
              <RequirePermission permission="dashboard.view">
                <FaqLibraryPage />
              </RequirePermission>
            }
          />

          <Route
            path="analytics"
            element={
              <RequirePermission permission="dashboard.view">
                <AnalyticsPage />
              </RequirePermission>
            }
          />

          <Route
            path="stock-incidents"
            element={
              <RequirePermission permission="stock-incidents.view">
                <StockIncidentsPage />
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