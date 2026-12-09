import { Flag, Truck } from 'lucide-react';
import StatusPill from '@/components/ui/StatusPill';
import { PAYMENT_STATUS_COLORS } from '@/config/orders';
import { titleCase } from '@/lib/format';

export function PaymentBadge({ status }) {
  return <StatusPill label={titleCase(status)} color={PAYMENT_STATUS_COLORS[status] ?? 'gray'} />;
}

export function FlagBadge({ reasons = [] }) {
  return (
    <span
      title={reasons.length ? reasons.join(', ') : 'Flagged for review'}
      className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-inset ring-red-600/20"
    >
      <Flag className="size-3" aria-hidden="true" />
      Flagged
    </span>
  );
}

export function NeedsCourierBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20">
      <Truck className="size-3" aria-hidden="true" />
      Needs courier
    </span>
  );
}

/** How the delivery column reads in lists. `order` is a row from the orders API. */
export function CourierCell({ order }) {
  switch (order.courierState) {
    case 'booked':
      return (
        <div>
          <p className="text-sm font-medium capitalize text-slate-800">{order.courier}</p>
          {order.courierStatus && <p className="text-[11px] text-slate-500">{titleCase(order.courierStatus)}</p>}
        </div>
      );
    case 'direct':
      return <span className="text-sm font-medium text-slate-700">Direct delivery</span>;
    case 'unbooked':
      return <NeedsCourierBadge />;
    default:
      return <span className="text-slate-300">—</span>;
  }
}