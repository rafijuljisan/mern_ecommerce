import { ChevronRight } from 'lucide-react';
import StatusBadge from '@/components/track/StatusBadge';
import useMoney from '@/hooks/useMoney';
import { formatDate } from '@/lib/format';

/** Several orders were found for a phone number. Picking one opens it by its order number. */
export default function OrderList({ orders, onSelect }) {
  const formatMoney = useMoney();

  return (
    <section className="sf-panel p-5 sm:p-6" aria-labelledby="track-list-title">
      <h2 id="track-list-title" className="text-base">
        {orders.length} orders found
      </h2>
      <p className="mt-1 text-sm text-ink-soft">Select an order to see where it is.</p>

      <ul className="mt-3 divide-y divide-line">
        {orders.map((order) => (
          <li key={order.orderNumber}>
            <button
              type="button"
              onClick={() => onSelect(order.orderNumber)}
              className="-mx-2 flex w-full items-center gap-3 rounded-control px-2 py-3.5 text-left transition-colors hover:bg-sunken focus-visible:bg-sunken focus-visible:outline-none"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-ink">#{order.orderNumber}</p>
                <p className="mt-0.5 text-xs text-ink-faint">
                  {formatDate(order.createdAt)} · {order.itemsCount} {order.itemsCount === 1 ? 'item' : 'items'}
                </p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="text-sm font-bold text-ink">{formatMoney(order.total)}</span>
                <StatusBadge status={order.status} label={order.statusLabel} />
              </div>

              <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}