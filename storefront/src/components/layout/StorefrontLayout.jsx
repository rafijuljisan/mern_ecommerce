import { Suspense, useCallback, useState } from 'react';
import { Outlet, useMatch } from 'react-router-dom';
import Announcement from '@/components/layout/Announcement';
import BottomBar from '@/components/layout/BottomBar';
import Footer from '@/components/layout/Footer';
import Header from '@/components/layout/Header';
import MobileDrawer from '@/components/layout/MobileDrawer';
import QuickCheckoutButton from '@/components/quick/QuickCheckoutButton';
import QuickCheckoutDrawer from '@/components/quick/QuickCheckoutDrawer';
import ScrollToTop from '@/components/system/ScrollToTop';
import PixelBridge from '@/components/system/PixelBridge';
import TrackingBridge from '@/components/system/TrackingBridge';
import QuickCheckoutProvider from '@/context/QuickCheckoutProvider';

/** The frame around every storefront page. */
export default function StorefrontLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setMenuOpen(false), []);
  // Product pages have their own sticky buy bar in that spot.
  const onProductPage = Boolean(useMatch('/shop/:slug'));

  return (
    <QuickCheckoutProvider>
      <div className="flex min-h-dvh flex-col">
        <a href="#main" className="sf-skip">
          Skip to content
        </a>

        <Announcement />
        <Header onOpenMenu={() => setMenuOpen(true)} />
        <MobileDrawer open={menuOpen} onClose={closeMenu} />

        <main id="main" className="flex-1 pb-24 md:pb-0">
          <Suspense
            fallback={
              <div className="grid min-h-[40vh] place-items-center" aria-hidden="true">
                <span className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>

        <Footer />
        {!onProductPage && <BottomBar />}

        {/* Always available, whether the full /cart and /checkout pages are on or off. */}
        <QuickCheckoutButton />
        <QuickCheckoutDrawer />

        <ScrollToTop />
        <TrackingBridge />
        <PixelBridge />
      </div>
    </QuickCheckoutProvider>
  );
}