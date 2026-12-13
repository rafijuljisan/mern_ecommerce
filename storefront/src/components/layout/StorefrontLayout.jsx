import { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Announcement from '@/components/layout/Announcement';
import BottomBar from '@/components/layout/BottomBar';
import Footer from '@/components/layout/Footer';
import Header from '@/components/layout/Header';
import MobileDrawer from '@/components/layout/MobileDrawer';
import ScrollToTop from '@/components/system/ScrollToTop';
import TrackingBridge from '@/components/system/TrackingBridge';

/** The frame around every storefront page. */
export default function StorefrontLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sf-skip">
        Skip to content
      </a>

      <Announcement />
      <Header onOpenMenu={() => setMenuOpen(true)} />
      <MobileDrawer open={menuOpen} onClose={closeMenu} />

      <main id="main" className="flex-1 pb-24 md:pb-0">
        <Outlet />
      </main>

      <Footer />
      <BottomBar />

      <ScrollToTop />
      <TrackingBridge />
    </div>
  );
}