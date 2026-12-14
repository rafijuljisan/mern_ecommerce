import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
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

// Next steps add order tracking and the policy pages here.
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
