import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader } from '@/components/ui/Card';
import { COLOR_HEX, useReveal } from '@/components/dashboard/dashboard-ui';
import { useAuth } from '@/hooks/useAuth';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const SIZE = 192;
const STROKE = 20;
const RADIUS = (SIZE - STROKE) / 2 - 3;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const CENTER = SIZE / 2;

const hexOf = (color) => COLOR_HEX[color] ?? COLOR_HEX.gray;

export default function StatusReport({ breakdown = [], total = 0 }) {
  const { can } = useAuth();
  const canView = can('orders.view');

  const [active, setActive] = useState(null);

  const sum = useMemo(() => breakdown.reduce((acc, item) => acc + item.count, 0), [breakdown]);
  const shown = useReveal(breakdown.map((item) => item.count).join(','));

  const segments = useMemo(() => {
    const live = breakdown.filter((item) => item.count > 0);
    const gap = live.length > 1 ? 3 : 0;
    let cumulative = 0;

    return live.map((item) => {
      const fraction = item.count / sum;
      const length = Math.max(0, fraction * CIRCUMFERENCE - gap);
      const segment = { ...item, length, offset: -cumulative * CIRCUMFERENCE };
      cumulative += fraction;
      return segment;
    });
  }, [breakdown, sum]);

  const focus = breakdown.find((item) => item.key === active);

  return (
    <Card className="h-full">
      <CardHeader title="Order status" subtitle="Where every order stands right now" />

      <div className="grid items-center gap-6 px-5 pb-5 pt-4 md:grid-cols-[12rem_1fr]">
        <div className="relative mx-auto" style={{ width: SIZE, height: SIZE }}>
          <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="Orders by status">
            <circle cx={CENTER} cy={CENTER} r={RADIUS} fill="none" stroke="#f1f5f9" strokeWidth={STROKE} />

            {segments.map((segment, index) => (
              <circle
                key={segment.key}
                cx={CENTER}
                cy={CENTER}
                r={RADIUS}
                fill="none"
                stroke={hexOf(segment.color)}
                strokeWidth={active === segment.key ? STROKE + 4 : STROKE}
                strokeDasharray={shown ? `${segment.length} ${CIRCUMFERENCE - segment.length}` : `0 ${CIRCUMFERENCE}`}
                strokeDashoffset={segment.offset}
                transform={`rotate(-90 ${CENTER} ${CENTER})`}
                opacity={active && active !== segment.key ? 0.3 : 1}
                style={{
                  transition: `stroke-dasharray 900ms cubic-bezier(.22,1,.36,1) ${index * 70}ms, stroke-width 150ms ease-out, opacity 150ms ease-out`,
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setActive(segment.key)}
                onMouseLeave={() => setActive(null)}
              />
            ))}
          </svg>

          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{focus ? focus.label : 'Total orders'}</p>
            <p className="mt-0.5 text-3xl font-semibold tabular-nums tracking-tight text-slate-900">
              {formatNumber(focus ? focus.count : total || sum)}
            </p>
            {focus && sum > 0 && <p className="text-xs tabular-nums text-slate-500">{Math.round((focus.count / sum) * 100)}%</p>}
          </div>
        </div>

        <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {breakdown.map((item, index) => {
            const percent = sum > 0 ? (item.count / sum) * 100 : 0;
            const Wrapper = canView ? Link : 'div';

            return (
              <li key={item.key}>
                <Wrapper
                  {...(canView ? { to: `/orders?status=${item.key}` } : {})}
                  onMouseEnter={() => setActive(item.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(item.key)}
                  onBlur={() => setActive(null)}
                  className={cn(
                    'block rounded-md px-2 py-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50',
                    canView && 'hover:bg-slate-50',
                    active === item.key && 'bg-slate-50',
                    item.count === 0 && 'opacity-60'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-slate-700">
                      <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: hexOf(item.color) }} aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      <span className="font-semibold text-slate-900">{formatNumber(item.count)}</span>
                      <span className="ml-1.5 text-xs text-slate-400">{Math.round(percent)}%</span>
                    </span>
                  </div>

                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-[width] duration-1000 ease-out motion-reduce:transition-none"
                      style={{
                        width: shown ? `${percent}%` : '0%',
                        backgroundColor: hexOf(item.color),
                        transitionDelay: `${index * 40}ms`,
                      }}
                    />
                  </div>
                </Wrapper>
              </li>
            );
          })}
        </ul>
      </div>
    </Card>
  );
}