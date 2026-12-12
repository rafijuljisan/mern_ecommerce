import { CheckCircle2, ClipboardList, Clock, Loader } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AnimatedNumber, RadialProgress } from '@/components/dashboard/dashboard-ui';
import { useAuth } from '@/hooks/useAuth';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const tileBase =
  'group relative flex items-center justify-between gap-3 overflow-hidden rounded-lg border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.05)]';
const tileLink =
  'transition-[box-shadow,border-color,transform] duration-200 ease-out hover:-translate-y-px hover:border-primary-200 hover:shadow-md hover:shadow-slate-900/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0';

function Tile({ tile, canView, total }) {
  const Icon = tile.icon;
  const percent = total > 0 ? (tile.value / total) * 100 : 0;
  const Wrapper = canView ? Link : 'div';

  return (
    <Wrapper {...(canView ? { to: tile.to } : {})} className={cn(tileBase, canView && tileLink)}>
      <span className={cn('absolute inset-y-3 left-0 w-0.5 rounded-r-full bg-current', tile.tone)} aria-hidden="true" />

      <div className="min-w-0 pl-1">
        <div className="flex items-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{tile.label}</p>
          {tile.attention && (
            <span className="relative flex size-2" aria-hidden="true">
              <span className="absolute inline-flex size-full rounded-full bg-amber-400 opacity-70 motion-safe:animate-ping" />
              <span className="relative inline-flex size-2 rounded-full bg-amber-500" />
            </span>
          )}
        </div>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
          <AnimatedNumber value={tile.value} />
        </p>
        <p className="mt-1 truncate text-xs text-slate-500">{tile.hint}</p>
      </div>

      {tile.ring ? (
        <RadialProgress percent={percent} className={tile.tone}>
          {Math.round(percent)}%
        </RadialProgress>
      ) : (
        <span
          className={cn('flex size-11 shrink-0 items-center justify-center rounded-md bg-primary-50 ring-1 ring-inset ring-primary-100', tile.tone)}
          aria-hidden="true"
        >
          <Icon className="size-5" />
        </span>
      )}
    </Wrapper>
  );
}

export default function OrderCounters({ orders }) {
  const { can } = useAuth();
  const canView = can('orders.view');

  const tiles = [
    {
      key: 'total',
      label: 'Total orders',
      value: orders.total,
      icon: ClipboardList,
      to: '/orders',
      hint: 'All time',
      tone: 'text-primary-600',
    },
    {
      key: 'pending',
      label: 'Pending',
      value: orders.pending,
      icon: Clock,
      to: '/orders?status=pending',
      hint: orders.pendingValue != null ? `${formatMoney(orders.pendingValue)} awaiting` : 'Awaiting confirmation',
      tone: 'text-amber-500',
      ring: true,
      attention: orders.pending > 0,
    },
    {
      key: 'processing',
      label: 'Processing',
      value: orders.processing,
      icon: Loader,
      to: '/orders?status=processing',
      hint: 'Being prepared and shipped',
      tone: 'text-blue-500',
      ring: true,
    },
    {
      key: 'delivered',
      label: 'Delivered',
      value: orders.delivered,
      icon: CheckCircle2,
      to: '/orders?status=delivered',
      hint: 'Share of all orders',
      tone: 'text-emerald-500',
      ring: true,
    },
  ];

  return (
    <section aria-label="Orders" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {tiles.map((tile) => (
        <Tile key={tile.key} tile={tile} canView={canView} total={orders.total} />
      ))}
    </section>
  );
}