import { useEffect, useId, useRef, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

/** Hex values for the order-status colour keys, for SVG strokes (Tailwind classes can't reach those). */
export const COLOR_HEX = {
  amber: '#f59e0b',
  sky: '#0ea5e9',
  slate: '#64748b',
  blue: '#3b82f6',
  indigo: '#6366f1',
  purple: '#a855f7',
  green: '#10b981',
  orange: '#f97316',
  rose: '#f43f5e',
  red: '#ef4444',
  gray: '#6b7280',
};

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

/* ------------------------------------------------------------------ motion hooks ------------------------------------------------------------------ */

/** false for the first painted frame, then true: lets CSS transitions play on mount and whenever `key` changes. */
export function useReveal(key = '') {
  const [shown, setShown] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(true);
      return undefined;
    }

    setShown(false);
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setShown(true));
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [key]);

  return shown;
}

/** Eases a number from its current value to `target`. */
export function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(() => (prefersReducedMotion() ? Number(target) || 0 : 0));
  const current = useRef(value);

  useEffect(() => {
    const to = Number(target) || 0;

    if (prefersReducedMotion() || current.current === to) {
      current.current = to;
      setValue(to);
      return undefined;
    }

    const from = current.current;
    const start = performance.now();
    let frame = 0;

    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const next = t === 1 ? to : from + (to - from) * (1 - (1 - t) ** 3);
      current.current = next;
      setValue(next);
      if (t < 1) frame = window.requestAnimationFrame(tick);
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

export function AnimatedNumber({ value, format = formatNumber, decimals = 0, className }) {
  const animated = useCountUp(value);
  const shown = decimals ? Number(animated.toFixed(decimals)) : Math.round(animated);
  return <span className={cn('tabular-nums', className)}>{format(shown)}</span>;
}

/** Measures an element's width and keeps it up to date. Returns [ref, width]. */
export function useElementWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;

    setWidth(node.clientWidth);
    if (typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, width];
}

/* ------------------------------------------------------------------ chart maths ------------------------------------------------------------------ */

/** Rounds a maximum up to a tidy axis ({ max, step }) so gridlines land on clean numbers. */
export function niceScale(max, ticks = 4) {
  if (!max || max <= 0) return { max: ticks, step: 1 };

  const rough = max / ticks;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const normal = rough / magnitude;
  const step = (normal <= 1 ? 1 : normal <= 2 ? 2 : normal <= 5 ? 5 : 10) * magnitude;

  return { max: step * Math.ceil(max / step), step };
}

/** Smooth curve through points (Catmull-Rom converted to Béziers). `bounds` clamps control points vertically. */
export function smoothPath(points, bounds) {
  if (points.length < 2) return '';

  const clamp = (y) => (bounds ? Math.min(bounds[1], Math.max(bounds[0], y)) : y);
  let d = `M${points[0][0]},${points[0][1]}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;

    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = clamp(p1[1] + (p2[1] - p0[1]) / 6);
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = clamp(p2[1] - (p3[1] - p1[1]) / 6);

    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2[0]},${p2[1]}`;
  }

  return d;
}

/* ------------------------------------------------------------------ small visuals ------------------------------------------------------------------ */

const TREND_TONES = {
  light: {
    up: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    down: 'bg-rose-50 text-rose-700 ring-rose-600/20',
    flat: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  },
  dark: {
    up: 'bg-white/15 text-white ring-white/25',
    down: 'bg-white/15 text-white ring-white/25',
    flat: 'bg-white/10 text-white/80 ring-white/20',
  },
};

/** "▲ 12.4%" style change badge. `tone="dark"` is for use on the gradient hero tile. */
export function TrendBadge({ current, previous, tone = 'light', className }) {
  const now = Number(current) || 0;
  const before = Number(previous) || 0;

  let direction = 'flat';
  let label = '0%';

  if (before === 0 && now > 0) {
    direction = 'up';
    label = 'New';
  } else if (before > 0) {
    const percent = ((now - before) / before) * 100;
    const size = Math.abs(percent);
    direction = size < 0.05 ? 'flat' : percent > 0 ? 'up' : 'down';
    label = `${size >= 100 ? Math.round(size) : size.toFixed(1)}%`;
  }

  const Icon = direction === 'up' ? ArrowUpRight : direction === 'down' ? ArrowDownRight : Minus;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[11px] font-semibold leading-none ring-1 ring-inset',
        TREND_TONES[tone][direction],
        className
      )}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </span>
  );
}

/** Tiny trend line with a soft fill. Draws in the current text colour (`text-*` on the className). */
export function Sparkline({ data, className }) {
  const gid = useId().replace(/:/g, '');
  const shown = useReveal(Array.isArray(data) ? data.join(',') : '');

  if (!Array.isArray(data) || data.length < 2) return null;

  const W = 120;
  const H = 40;
  const pad = 3;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const flat = max === min;

  const points = data.map((value, index) => [
    (index / (data.length - 1)) * W,
    flat ? H / 2 : pad + (H - pad * 2) * (1 - (value - min) / (max - min)),
  ]);

  const line = smoothPath(points, [pad, H - pad]);
  const area = `${line} L${W},${H} L0,${H} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className={cn('overflow-visible', className)} aria-hidden="true">
      <defs>
        <linearGradient id={`${gid}-fill`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.35" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d={area}
        fill={`url(#${gid}-fill)`}
        style={{ opacity: shown ? 1 : 0, transition: 'opacity 700ms ease-out 300ms' }}
      />
      <path
        d={line}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
        pathLength="1"
        style={{
          strokeDasharray: 1,
          strokeDashoffset: shown ? 0 : 1,
          transition: 'stroke-dashoffset 1000ms cubic-bezier(.22,1,.36,1)',
        }}
      />
    </svg>
  );
}

/** Ring showing a 0–100 percentage. Colour comes from a `text-*` class on the className. */
export function RadialProgress({ percent, size = 56, stroke = 5, className, children }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const shown = useReveal(String(clamped));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-slate-200/80" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={shown ? circumference * (1 - clamped / 100) : circumference}
          style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center text-[11px] font-semibold text-slate-700">{children}</div>
    </div>
  );
}