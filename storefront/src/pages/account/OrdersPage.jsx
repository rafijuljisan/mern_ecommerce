import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Package } from 'lucide-react';
import { ORDERS_KEY, fetchOrders } from '@/api/account';
import { ListSkeleton, LoadError } from '@/components/account/QueryStates';
import StatusBadge from '@/components/track/StatusBadge';
import EmptyState from '@/components/ui/EmptyState';
import useMoney from '@/hooks/useMoney';
import usePageTitle from '@/hooks/usePageTitle';
import { formatDate } from '@/lib/format';

/** "Product A, Product B +2 more" */
function itemsSummary(items) {
  const names = items.slice(0, 2).map((item) => item.productName);
  const more = items.length - names.length;
  return `${names.join(', ')}${more > 0 ? ` +${more} more` : ''}`;
}

export default function OrdersPage() {
  usePageTitle('My orders');
  const formatMoney = useMoney();
  const { data: orders, isPending, error, refetch } = useQuery({ queryKey: ORDERS_KEY, queryFn: fetchOrders });

  if (isPending) return <ListSkeleton rows={4} />;
  if (error) return <LoadError error={error} onRetry={refetch} fallback="We could not load your orders." />;

  if (orders.length === 0) {
    return (
      <EmptyState icon={Package} title="No orders yet" text="When you place an order it will show up here, with live tracking and your invoice.">
        <Link to="/shop" className="sf-btn sf-btn--primary">
          Start shopping
        </Link>
      </EmptyState>
    );
  }

  return (
    <section aria-labelledby="orders-title">
      <h2 id="orders-title" className="mb-3 text-lg">
        My orders
      </h2>

      <ul className="sf-panel divide-y divide-line overflow-hidden">
        {orders.map((order) => (
          <li key={order.id}>
            <Link to={`/account/orders/${order.id}`} className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-sunken focus-visible:bg-sunken focus-visible:outline-none sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-ink">#{order.orderNumber}</p>
                <p className="mt-0.5 truncate text-xs text-ink-soft">{itemsSummary(order.items)}</p>
                <p className="mt-0.5 text-xs text-ink-faint">{formatDate(order.createdAt)}</p>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <span className="text-sm font-bold text-ink">{formatMoney(order.total)}</span>
                <StatusBadge status={order.status} label={order.statusLabel} />
              </div>

              <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
