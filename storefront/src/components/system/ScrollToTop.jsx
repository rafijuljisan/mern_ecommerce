import { useEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

/** New page = start at the top. Back/forward keep the browser's own scroll position. */
export default function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const type = useNavigationType();

  useEffect(() => {
    if (type === 'POP' || hash) return;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname, hash, type]);

  return null;
}