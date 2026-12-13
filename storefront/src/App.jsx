import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import StorefrontLayout from '@/components/layout/StorefrontLayout';
import ComingSoonPage from '@/pages/ComingSoonPage';
import HomePage from '@/pages/HomePage';

// Everything except the home page is loaded on demand, so the first visit downloads less.
const ShopPage = lazy(() => import('@/pages/ShopPage'));
const ProductPage = lazy(() => import('@/pages/ProductPage'));
const FlashSalePage = lazy(() => import('@/pages/FlashSalePage'));
const FoundationPage = lazy(() => import('@/pages/FoundationPage'));

// Next steps add cart, checkout, order tracking and the policy pages here.
export default function App() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="shop/:slug" element={<ProductPage />} />
        <Route path="category/:slug" element={<ShopPage />} />
        <Route path="flash-sale" element={<FlashSalePage />} />
        {/* Design playground: try every theme, mode, accent, font and corner style. Development only. */}
        {import.meta.env.DEV && <Route path="_design" element={<FoundationPage />} />}
        <Route path="*" element={<ComingSoonPage />} />
      </Route>
    </Routes>
  );
}