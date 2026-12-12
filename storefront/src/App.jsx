import { Navigate, Route, Routes } from 'react-router-dom';
import FoundationPage from '@/pages/FoundationPage';

// Step 2 replaces the index route with the real storefront shell (header, footer) and the Home page.
export default function App() {
  return (
    <Routes>
      <Route index element={<FoundationPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}