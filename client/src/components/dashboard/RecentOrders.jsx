import { ShoppingCart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import StatusPill from '@/components/ui/StatusPill';
import { DataTable, EmptyState, Td, Th } from '@/components/ui/TableParts';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime, formatMoney, methodLabel, timeAgo } from '@/lib/format';

export default function RecentOrders({ orders = [] }) {
  const { can } = useAuth();
  const canView = can('orders.view');

  return (
    <Card>
      <CardHeader
        title="Recent orders"
        subtitle="The latest orders across all channels"
        action={
          canView && (
            <Link
              to="/orders"
              className="rounded text-xs font-semibold text-primary-600 hover:text-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50"
            >
              View all →
            </Link>
          )
        }
      />

      <CardBody>
        {orders.length === 0 ? (
          <div className="rounded-lg border border-slate-300">
            <EmptyState icon={ShoppingCart} title="No orders yet" text="Orders will appear here as soon as customers check out." />
          </div>
        ) : (
          <DataTable caption="Recent orders">
            <thead>
              <tr>
                <Th>Order</Th>
                <Th>Customer</Th>
                <Th align="center">Items</Th>
                <Th>Payment</Th>
                <Th align="right">Total</Th>
                <Th>Status</Th>
                <Th>Placed</Th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id}>
                  <Td className="whitespace-nowrap font-semibold">
                    {canView ? (
                      <Link
                        to={`/orders/${order.id}`}
                        className="rounded text-primary-700 hover:text-primary-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50"
                      >
                        {order.orderNumber}
                      </Link>
                    ) : (
                      order.orderNumber
                    )}
                  </Td>

                  <Td>
                    <p className="max-w-[14rem] truncate font-medium text-slate-800">{order.customerName}</p>
                    {order.customerEmail && <p className="max-w-[14rem] truncate text-xs text-slate-500">{order.customerEmail}</p>}
                  </Td>

                  <Td align="center" className="tabular-nums">
                    {order.itemsCount}
                  </Td>

                  <Td className="whitespace-nowrap">{methodLabel(order.paymentMethod)}</Td>

                  <Td numeric className="whitespace-nowrap font-semibold text-slate-900">
                    {formatMoney(order.total)}
                  </Td>

                  <Td>
                    <StatusPill label={order.statusLabel} color={order.statusColor} pulse={order.status === 'pending'} />
                  </Td>

                  <Td className="whitespace-nowrap text-xs text-slate-500">
                    <span title={formatDateTime(order.createdAt)}>{timeAgo(order.createdAt) === 'now' ? 'Just now' : `${timeAgo(order.createdAt)} ago`}</span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </DataTable>
        )}
      </CardBody>
    </Card>
  );
}