import { useEffect, useRef, useState } from 'react';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Counts from the previous value to the new one. `format` receives the in-between number,
 * so round inside it for whole-number counters: format={(n) => formatNumber(Math.round(n))}.
 */
export default function AnimatedNumber({ value, format = String, duration = 700 }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(0);
  const shown = useRef(0);

  useEffect(() => {
    if (shown.current === target || reducedMotion()) {
      shown.current = target;
      setDisplay(target);
      return undefined;
    }

    const from = shown.current;
    const startedAt = performance.now();
    let frame;

    const tick = (now) => {
      const progress = Math.min(1, (now - startedAt) / duration);
      const eased = 1 - (1 - progress) ** 3;

      shown.current = progress === 1 ? target : from + (target - from) * eased;
      setDisplay(shown.current);

      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return <span className="tabular-nums">{format(display)}</span>;
}