import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { initTracking, trackPage } from '@/lib/visitorTracker';

/** First-party visitor analytics: one page view per route change (the tracker de-duplicates double fires). */
export default function TrackingBridge() {
  const { pathname, search } = useLocation();
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      initTracking();
      return;
    }
    trackPage();
  }, [pathname, search]);

  return null;
}