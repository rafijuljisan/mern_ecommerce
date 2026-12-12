import { useId, useMemo, useState } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import {
  niceScale,
  prefersReducedMotion,
  smoothPath,
  useElementWidth,
  useReveal,
} from '@/components/dashboard/dashboard-ui';
import { formatCompact, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const HEIGHT = 250;
const M = { top: 14, right: 10, bottom: 40, left: 50 };

const dayLabel = (iso) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function Stat({ label, value, sub }) {
  return (
    <div className="bg-white px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-slate-900">{value}</p>
      {sub && <p className="truncate text-[11px] text-slate-400">{sub}</p>}
    </div>
  );
}

export default function WeeklyChart({ weekly, today }) {
  const modes = useMemo(
    () => [weekly.sales && { key: 'sales', label: 'Sales' }, weekly.orders && { key: 'orders', label: 'Orders' }].filter(Boolean),
    [weekly.sales, weekly.orders]
  );

  const [picked, setPicked] = useState(null);
  const [hover, setHover] = useState(null);
  const [ref, width] = useElementWidth();
  const gid = useId().replace(/:/g, '');

  const mode = modes.find((item) => item.key === picked)?.key ?? modes[0]?.key;
  const values = (mode && weekly[mode]) || [];
  const shown = useReveal(`${mode}:${values.join(',')}`);

  if (!mode) return null;

  const isSales = mode === 'sales';
  const fmt = isSales ? formatMoney : formatNumber;
  const axisFmt = (value) => (isSales ? `৳${formatCompact(value)}` : formatCompact(value));
  const otherKey = isSales ? 'orders' : 'sales';
  const other = weekly[otherKey];

  const n = values.length;
  const todayIdx = weekly.dates?.indexOf(today) ?? -1;
  const visible = todayIdx >= 0 ? todayIdx + 1 : n;
  const seen = values.slice(0, visible);

  const total = seen.reduce((sum, value) => sum + value, 0);
  const average = visible > 0 ? total / visible : 0;
  const peak = Math.max(0, ...seen);
  const bestIdx = peak > 0 ? seen.indexOf(peak) : -1;

  /* geometry */
  const innerW = Math.max(0, width - M.left - M.right);
  const innerH = HEIGHT - M.top - M.bottom;
  const band = n > 0 ? innerW / n : 0;
  const xAt = (index) => M.left + band * (index + 0.5);
  const scale = niceScale(Math.max(0, ...values));
  const yAt = (value) => M.top + innerH * (1 - value / scale.max);
  const ticks = Array.from({ length: Math.round(scale.max / scale.step) + 1 }, (_, index) => index * scale.step);
  const baseline = M.top + innerH;

  const points = seen.map((value, index) => [xAt(index), yAt(value)]);
  const linePath = smoothPath(points, [M.top, baseline]);
  const areaPath = points.length > 1 ? `${linePath} L${points[points.length - 1][0]},${baseline} L${points[0][0]},${baseline} Z` : '';
  const barWidth = Math.min(40, band * 0.56);
  const pulse = isSales && todayIdx === visible - 1 && !prefersReducedMotion();

  const onMove = (event) => {
    if (band <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - rect.left - M.left) / band);
    setHover(index >= 0 && index < visible ? index : null);
  };

  const tipLeft = hover == null ? 0 : clamp(xAt(hover) - 80, 4, Math.max(4, width - 164));

  return (
    <Card className="h-full">
      <CardHeader
        title="This week"
        subtitle="Saturday to Friday · Dhaka time"
        action={
          modes.length > 1 && (
            <div role="group" aria-label="Chart metric" className="inline-flex rounded-md border border-slate-300 bg-slate-100 p-0.5">
              {modes.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={item.key === mode}
                  onClick={() => {
                    setPicked(item.key);
                    setHover(null);
                  }}
                  className={cn(
                    'rounded px-2.5 py-1 text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50',
                    item.key === mode ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )
        }
      />

      <div className="px-5 pb-5 pt-4">
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border border-slate-200 bg-slate-200">
          <Stat label={isSales ? 'Week total' : 'Orders this week'} value={fmt(total)} />
          <Stat label="Daily average" value={fmt(isSales ? average : Math.round(average * 10) / 10)} />
          <Stat
            label="Best day"
            value={bestIdx >= 0 ? weekly.labels[bestIdx] : '—'}
            sub={bestIdx >= 0 ? fmt(seen[bestIdx]) : 'No data yet'}
          />
        </div>

        <div
          ref={ref}
          className="relative mt-4 touch-pan-y select-none"
          style={{ height: HEIGHT }}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {width > 0 && (
            <svg width={width} height={HEIGHT} role="img" aria-label={`${isSales ? 'Sales' : 'Orders'} per day this week`}>
              <defs>
                <linearGradient id={`${gid}-area`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" className="text-primary-500" style={{ stopColor: 'currentColor', stopOpacity: 0.3 }} />
                  <stop offset="1" className="text-primary-500" style={{ stopColor: 'currentColor', stopOpacity: 0 }} />
                </linearGradient>
                <linearGradient id={`${gid}-line`} x1="0" x2="1" y1="0" y2="0">
                  <stop offset="0" className="text-primary-400" style={{ stopColor: 'currentColor' }} />
                  <stop offset="1" className="text-primary-700" style={{ stopColor: 'currentColor' }} />
                </linearGradient>
                <linearGradient id={`${gid}-bar`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" className="text-primary-500" style={{ stopColor: 'currentColor' }} />
                  <stop offset="1" className="text-primary-700" style={{ stopColor: 'currentColor' }} />
                </linearGradient>
                <linearGradient id={`${gid}-bar-soft`} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" className="text-primary-300" style={{ stopColor: 'currentColor' }} />
                  <stop offset="1" className="text-primary-400" style={{ stopColor: 'currentColor' }} />
                </linearGradient>
              </defs>

              {/* grid + y axis */}
              {ticks.map((tick) => (
                <g key={tick}>
                  <line
                    x1={M.left}
                    x2={width - M.right}
                    y1={yAt(tick)}
                    y2={yAt(tick)}
                    stroke={tick === 0 ? '#cbd5e1' : '#e2e8f0'}
                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                  />
                  <text x={M.left - 8} y={yAt(tick)} textAnchor="end" dominantBaseline="middle" className="fill-slate-400 text-[10px] tabular-nums">
                    {axisFmt(tick)}
                  </text>
                </g>
              ))}

              {/* x axis */}
              {values.map((_, index) => {
                const isToday = index === todayIdx;
                return (
                  <g key={index}>
                    <text
                      x={xAt(index)}
                      y={baseline + 17}
                      textAnchor="middle"
                      className={cn('text-[11px]', isToday ? 'fill-primary-700 font-semibold' : 'fill-slate-500')}
                    >
                      {weekly.labels[index]}
                    </text>
                    <text x={xAt(index)} y={baseline + 30} textAnchor="middle" className="fill-slate-400 text-[10px]">
                      {weekly.dates?.[index]?.slice(8)}
                    </text>
                  </g>
                );
              })}

              {/* hover crosshair */}
              {hover != null && (
                <line x1={xAt(hover)} x2={xAt(hover)} y1={M.top} y2={baseline} stroke="#94a3b8" strokeDasharray="3 3" />
              )}

              {isSales ? (
                <g>
                  {areaPath && (
                    <path d={areaPath} fill={`url(#${gid}-area)`} style={{ opacity: shown ? 1 : 0, transition: 'opacity 800ms ease-out 400ms' }} />
                  )}
                  {linePath && (
                    <path
                      d={linePath}
                      fill="none"
                      stroke={`url(#${gid}-line)`}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      pathLength="1"
                      style={{
                        strokeDasharray: 1,
                        strokeDashoffset: shown ? 0 : 1,
                        transition: 'stroke-dashoffset 1100ms cubic-bezier(.22,1,.36,1)',
                      }}
                    />
                  )}

                  {points.map(([x, y], index) => (
                    <circle
                      key={index}
                      cx={x}
                      cy={y}
                      r={hover === index ? 5 : 3}
                      className="fill-white stroke-primary-600"
                      strokeWidth="2"
                      style={{ opacity: shown ? 1 : 0, transition: `opacity 400ms ease-out ${500 + index * 60}ms, r 120ms ease-out` }}
                    />
                  ))}

                  {pulse && points.length > 0 && (
                    <circle cx={points[points.length - 1][0]} cy={points[points.length - 1][1]} r="4" className="fill-primary-500" opacity="0.4">
                      <animate attributeName="r" values="4;11;4" dur="2s" repeatCount="indefinite" />
                      <animate attributeName="opacity" values="0.45;0;0.45" dur="2s" repeatCount="indefinite" />
                    </circle>
                  )}
                </g>
              ) : (
                <g>
                  {values.map((value, index) => {
                    const height = (innerH * value) / scale.max;
                    const future = index >= visible;
                    const strong = index === hover || index === todayIdx;

                    if (future || value <= 0) {
                      return (
                        <rect
                          key={index}
                          x={xAt(index) - barWidth / 2}
                          y={baseline - 3}
                          width={barWidth}
                          height="3"
                          rx="1.5"
                          className={future ? 'fill-slate-100' : 'fill-slate-200'}
                        />
                      );
                    }

                    return (
                      <rect
                        key={index}
                        x={xAt(index) - barWidth / 2}
                        y={baseline - height}
                        width={barWidth}
                        height={height}
                        rx="3"
                        fill={`url(#${gid}-${strong ? 'bar' : 'bar-soft'})`}
                        style={{
                          transformBox: 'fill-box',
                          transformOrigin: 'bottom',
                          transform: shown ? 'scaleY(1)' : 'scaleY(0)',
                          transition: `transform 700ms cubic-bezier(.22,1,.36,1) ${index * 55}ms`,
                        }}
                      />
                    );
                  })}
                </g>
              )}
            </svg>
          )}

          {hover != null && (
            <div
              className="pointer-events-none absolute z-10 w-40 rounded-md border border-slate-200 bg-white/95 p-2.5 text-xs shadow-lg shadow-slate-900/10 backdrop-blur"
              style={{ left: tipLeft, top: M.top }}
            >
              <p className="font-semibold text-slate-800">{weekly.dates?.[hover] ? dayLabel(weekly.dates[hover]) : weekly.labels[hover]}</p>
              <p className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-slate-500">{isSales ? 'Sales' : 'Orders'}</span>
                <span className="font-semibold tabular-nums text-slate-900">{fmt(values[hover])}</span>
              </p>
              {other && (
                <p className="mt-0.5 flex items-center justify-between gap-2">
                  <span className="text-slate-500">{isSales ? 'Orders' : 'Sales'}</span>
                  <span className="tabular-nums text-slate-700">{(isSales ? formatNumber : formatMoney)(other[hover])}</span>
                </p>
              )}
            </div>
          )}
        </div>

        <ul className="sr-only">
          {values.map((value, index) => (
            <li key={index}>
              {weekly.labels[index]}: {fmt(value)}
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}