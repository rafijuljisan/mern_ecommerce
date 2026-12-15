import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, Download, PackageSearch } from 'lucide-react';
import { ORDERS_KEY, downloadInvoice, fetchOrders } from '@/api/account';
import { ListSkeleton, LoadError } from '@/components/account/QueryStates';
import OrderResult from '@/components/track/OrderResult';
import EmptyState from '@/components/ui/EmptyState';
import LoadingButton from '@/components/ui/LoadingButton';
import useAuth from '@/hooks/useAuth';
import usePageTitle from '@/hooks/usePageTitle';
import useToast from '@/hooks/useToast';
import { parseApiError } from '@/lib/errors';

/** Customers see the same order card as on the public tracking page; it expects the history newest first. */
const forTracking = (order, fallbackName) => ({
  ...order,
  customerName: order.customerName || fallbackName,
  history: [...order.history].reverse(),
});

export default function OrderDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const { data: orders, isPending, error, refetch } = useQuery({ queryKey: ORDERS_KEY, queryFn: fetchOrders });

  const order = orders?.find((candidate) => candidate.id === id);
  usePageTitle(order ? `Order #${order.orderNumber}` : 'Order');

  const invoice = useMutation({
    mutationFn: () => downloadInvoice(order.id, order.orderNumber),
    onError: (caught) => toast.error(parseApiError(caught, 'Could not download the invoice. Please try again.').message),
  });

  if (isPending) return <ListSkeleton rows={1} height="h-96" />;
  if (error) return <LoadError error={error} onRetry={refetch} fallback="We could not load this order." />;

  if (!order) {
    return (
      <EmptyState icon={PackageSearch} title="Order not found" text="We could not find that order in your account.">
        <Link to="/account/orders" className="sf-btn sf-btn--primary">
          See all orders
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/account/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft transition-colors hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden="true" />
          All orders
        </Link>

        <LoadingButton variant="ghost" size="sm" loading={invoice.isPending} onClick={() => invoice.mutate()}>
          <Download className="size-4" aria-hidden="true" />
          Download invoice
        </LoadingButton>
      </div>

      <OrderResult order={forTracking(order, user.name)} />
    </div>
  );
}
