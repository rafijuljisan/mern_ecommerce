import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import useSettings from '@/hooks/useSettings';
import { initPixels, pixelPageView } from '@/lib/pixels';

/** Loads the Facebook / TikTok pixels from the admin settings and sends a PageView per page. */
export default function PixelBridge() {
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const { facebookPixel, tiktokPixel } = settings.analytics;
  const facebookId = facebookPixel.enabled ? facebookPixel.id : '';
  const tiktokId = tiktokPixel.enabled ? tiktokPixel.id : '';
  const first = useRef(true);

  // Installing a pixel already sends its first PageView.
  useEffect(() => {
    initPixels({ facebookId, tiktokId });
  }, [facebookId, tiktokId]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    pixelPageView();
  }, [pathname]);

  return null;
}