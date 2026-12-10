import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, RefreshCw, Repeat2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchOrder, orderKey } from '@/api/orders';
import { FlagBadge, NeedsCourierBadge } from '@/components/orders/OrderBadges';
import {
  ConfirmationCard,
  CustomerCard,
  DeliveryCard,
  FraudCard,
  ItemsCard,
  PaymentCard,
  SourceCard,
} from '@/components/orders/OrderDetailCards';
import CourierActions from '@/components/orders/CourierActions';
import CreateOrderButton from '@/components/orders/CreateOrderButton';
import DocumentButtons from '@/components/orders/DocumentButtons';
import FraudActions from '@/components/orders/FraudActions';
import IpLocationCard from '@/components/orders/IpLocationCard';
import TrackingTimeline from '@/components/orders/TrackingTimeline';
import OrderActions from '@/components/orders/OrderActions';
import OrderNotes from '@/components/orders/OrderNotes';
import OrderTimeline from '@/components/orders/OrderTimeline';
import StatusChangeDialog from '@/components/orders/StatusChangeDialog';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import StatusPill from '@/components/ui/StatusPill';
import { useAuth } from '@/hooks/useAuth';
import { usePageTitle } from '@/hooks/usePageTitle';
import { parseApiError } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

const Block = ({ className }) => <div className={`animate-pulse rounded-md bg-slate-200/70 ${className}`} />;

function DetailSkeleton() {
  return (
    <div className="space-y-5" role="status" aria-label="Loading order">
      <Block className="h-8 w-64" />
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <Card className="p-5">
            <Block className="h-48 w-full" />
          </Card>
          <Card className="p-5">
            <Block className="h-40 w-full" />
          </Card>
        </div>
        <div className="space-y-5">
          <Card className="p-5">
            <Block className="h-44 w-full" />
          </Card>
          <Card className="p-5">
            <Block className="h-28 w-full" />
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const { can } = useAuth();
  const [statusOpen, setStatusOpen] = useState(false);

  const query = useQuery({ queryKey: orderKey(id), queryFn: () => fetchOrder(id), retry: false });
  const order = query.data;

  usePageTitle(order ? `Order #${order.orderNumber}` : 'Order');

  if (query.isPending) return <DetailSkeleton />;

  if (query.isError) {
    const { message, status } = parseApiError(query.error, 'Could not load this order.');
    const missing = [400, 404, 422].includes(status);

    return (
      <div className="space-y-4">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900">
          <ArrowLeft className="size-4" aria-hidden="true" /> Back to orders
        </Link>

        {missing ? (
          <Card className="mx-auto mt-6 max-w-md p-8 text-center">
            <h1 className="text-lg font-bold text-slate-900">Order not found</h1>
            <p className="mt-1.5 text-sm text-slate-500">It may have been deleted, or the link is wrong.</p>
          </Card>
        ) : (
          <Alert variant="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{message}</span>
              <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
                Try again
              </Button>
            </div>
          </Alert>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 transition hover:text-slate-900">
        <ArrowLeft className="size-4" aria-hidden="true" /> Back to orders
      </Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">#{order.orderNumber}</h1>
            <StatusPill label={order.statusLabel} color={order.statusColor} />
            {order.isFlagged && <FlagBadge reasons={order.flagReasons} />}
            {order.needsAttention && <NeedsCourierBadge />}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatDateTime(order.createdAt)}
            {order.status === 'cancelled' && order.cancelReason ? ` · Cancelled: ${order.cancelReason}` : ''}
            {order.status === 'on_hold' && order.holdReason ? ` · On hold: ${order.holdReason}` : ''}
            {order.status === 'scheduled' && order.shipAfter ? ` · Ships ${formatDateTime(order.shipAfter)}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => query.refetch()} disabled={query.isFetching} aria-label="Refresh order">
            <RefreshCw className={cn('size-4', query.isFetching && 'animate-spin')} aria-hidden="true" />
          </Button>

          <DocumentButtons order={order} />
          <CreateOrderButton reorderFrom={order.id} />

          {can('orders.edit') && (
            <Button onClick={() => setStatusOpen(true)}>
              <Repeat2 className="size-4" aria-hidden="true" />
              Change status
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          <ItemsCard order={order} />
          <TrackingTimeline order={order} />
          <OrderTimeline history={order.history} />
          <OrderNotes order={order} />
        </div>

        <div className="space-y-5">
          <OrderActions order={order} />
          <CustomerCard order={order} />
          <PaymentCard order={order} />
          <DeliveryCard order={order} />
          <CourierActions order={order} />
          <ConfirmationCard order={order} />
          <FraudCard order={order} />
          <FraudActions order={order} />
          <IpLocationCard order={order} />
          <SourceCard order={order} />
        </div>
      </div>

      <StatusChangeDialog order={order} open={statusOpen} onClose={() => setStatusOpen(false)} />
    </div>
  );
}