import { useEffect, useState } from 'react';

/**
 * Scroll behaviour for the header.
 *   scrolled  the page has moved past `threshold` (header condenses)
 *   hidden    the visitor is scrolling down past `hideAfter` (the header slides away on phones, returns on scroll up)
 * It also writes the page scroll progress (0 to 1) to the --sf-progress CSS variable without re-rendering.
 */
export default function useScrollState({ threshold = 8, hideAfter = 240 } = {}) {
  const [state, setState] = useState({ scrolled: false, hidden: false });

  useEffect(() => {
    const root = document.documentElement;
    let last = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const max = root.scrollHeight - window.innerHeight;
      root.style.setProperty('--sf-progress', max > 0 ? Math.min(1, y / max).toFixed(4) : '0');

      const delta = y - last;
      setState((previous) => {
        const scrolled = y > threshold;
        let hidden = previous.hidden;
        if (y < hideAfter) hidden = false;
        else if (delta > 6) hidden = true;
        else if (delta < -6) hidden = false;

        return previous.scrolled === scrolled && previous.hidden === hidden ? previous : { scrolled, hidden };
      });
      if (Math.abs(delta) > 6) last = y;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [threshold, hideAfter]);

  return state;
}