import { Route, Routes } from 'react-router-dom';
import StorefrontLayout from '@/components/layout/StorefrontLayout';
import ComingSoonPage from '@/pages/ComingSoonPage';
import FlashSalePage from '@/pages/FlashSalePage';
import FoundationPage from '@/pages/FoundationPage';
import HomePage from '@/pages/HomePage';
import ShopPage from '@/pages/ShopPage';

// Next steps add product detail, cart and checkout pages here.
export default function App() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        <Route index element={<HomePage />} />
        <Route path="shop" element={<ShopPage />} />
        <Route path="category/:slug" element={<ShopPage />} />
        <Route path="flash-sale" element={<FlashSalePage />} />
        {/* Design playground: try every theme, mode, accent, font and corner style. Development only. */}
        {import.meta.env.DEV && <Route path="_design" element={<FoundationPage />} />}
        <Route path="*" element={<ComingSoonPage />} />
      </Route>
    </Routes>
  );
}