import { Route, Routes } from 'react-router-dom';
import StorefrontLayout from '@/components/layout/StorefrontLayout';
import ComingSoonPage from '@/pages/ComingSoonPage';
import FoundationPage from '@/pages/FoundationPage';
import HomePage from '@/pages/HomePage';

// Next steps add shop, product, cart and checkout pages here.
export default function App() {
  return (
    <Routes>
      <Route element={<StorefrontLayout />}>
        <Route index element={<HomePage />} />
        {/* Design playground: try every theme, mode, accent, font and corner style. Development only. */}
        {import.meta.env.DEV && <Route path="_design" element={<FoundationPage />} />}
        <Route path="*" element={<ComingSoonPage />} />
      </Route>
    </Routes>
  );
}