import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import GuestRoute from '@/components/auth/GuestRoute';
import RequireAuth from '@/components/auth/RequireAuth';
import StorefrontLayout from '@/components/layout/StorefrontLayout';
import RequireFullCheckout from '@/components/system/RequireFullCheckout';
import ComingSoonPage from '@/pages/ComingSoonPage';
import HomePage from '@/pages/HomePage';

// Everything except the home page is loaded on demand, so the first visit downloads less.
const ShopPage = lazy(() => import('@/pages/ShopPage'));
const CategoriesPage = lazy(() => import('@/pages/CategoriesPage'));
const ProductDetailPage = lazy(() => import('@/pages/ProductDetailPage'));
const FlashSalePage = lazy(() => import('@/pages/FlashSalePage'));
const FoundationPage = lazy(() => import('@/pages/FoundationPage'));
const CartPage = lazy(() => import('@/pages/CartPage'));
const CheckoutPage = lazy(() => import('@/pages/CheckoutPage'));
const OrderSuccessPage = lazy(() => import('@/pages/OrderSuccessPage'));
const TrackOrderPage = lazy(() => import('@/pages/TrackOrderPage'));
const PolicyPage = lazy(() => import('@/pages/PolicyPage'));

// Customer account: sign-in pages and the dashboard.
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('@/pages/auth/ResetPasswordPage'));
const SocialCallbackPage = lazy(() => import('@/pages/auth/SocialCallbackPage'));
const AccountLayout = lazy(() => import('@/pages/account/AccountLayout'));
const OrdersPage = lazy(() => import('@/pages/account/OrdersPage'));
const OrderDetailPage = lazy(() => import('@/pages/account/OrderDetailPage'));
const ProfilePage = lazy(() => import('@/pages/account/ProfilePage'));
const AddressesPage = lazy(() => import('@/pages/account/AddressesPage'));
const WishlistPage = lazy(() => import('@/pages/account/WishlistPage'));
const SecurityPage = lazy(() => import('@/pages/account/SecurityPage'));

// The policy pages are added in a later step.
export default function App() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="shop/:slug" element={<ProductDetailPage />} />
        <Route path="category" element={<CategoriesPage />} />
        <Route path="category/:slug" element={<ShopPage />} />
        <Route path="flash-sale" element={<FlashSalePage />} />
        <Route path="order/success/:id" element={<OrderSuccessPage />} />
        <Route path="track-order" element={<TrackOrderPage />} />
        <Route path="track-order/:orderNumber" element={<TrackOrderPage />} />
        <Route path="policies/:slug" element={<PolicyPage />} />

        {/* Sign-in pages are for guests only; a signed-in customer is sent to their account. */}
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>
        <Route path="reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="auth/callback" element={<SocialCallbackPage />} />

        {/* My account: needs a signed-in customer. */}
        <Route path="account" element={<RequireAuth />}>
          <Route element={<AccountLayout />}>
            <Route index element={<Navigate to="orders" replace />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderDetailPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="addresses" element={<AddressesPage />} />
            <Route path="wishlist" element={<WishlistPage />} />
            <Route path="security" element={<SecurityPage />} />
          </Route>
        </Route>
        {/* /cart and /checkout exist only while "Full cart and checkout pages" is on (Admin > Settings). */}
        <Route element={<RequireFullCheckout />}>
          <Route path="cart" element={<CartPage />} />
          <Route path="checkout" element={<CheckoutPage />} />
        </Route>
        {/* Design playground: try every theme, mode, accent, font and corner style. Development only. */}
        {import.meta.env.DEV && <Route path="_design" element={<FoundationPage />} />}
        <Route path="*" element={<ComingSoonPage />} />
      </Route>
    </Routes>
  );
}
