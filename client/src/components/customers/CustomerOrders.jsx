import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ShoppingBag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { customerKey, fetchCustomerOrders } from '@/api/customers';
import Panel from '@/components/ui/Panel';
import Pagination from '@/components/ui/Pagination';
import StatusPill from '@/components/ui/StatusPill';
import { EmptyState, SkeletonRows, Th } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import { ORDER_STATUSES, PAGE_SIZES, methodName } from '@/config/orders';
import { parseApiError } from '@/lib/errors';
import { formatDateTime, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const EMPTY = [];
const STATUS_OPTIONS = [{ value: '', label: 'All statuses' }, ...ORDER_STATUSES.map((status) => ({ value: status.key, label: status.label }))];

/** Full, paginated order history of one customer. */
export default function CustomerOrders({ customerId }) {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(PAGE_SIZES[0]);

  const params = { page, limit, status: status || undefined };
  const query = useQuery({
    queryKey: [...customerKey(customerId), 'orders', params],
    queryFn: () => fetchCustomerOrders(customerId, params),
    placeholderData: keepPreviousData,
  });

  const orders = query.data?.items ?? EMPTY;
  const meta = query.data?.meta;

  return (
    <Panel
      flush
      title="Order history"
      description={meta ? `${meta.total} order${meta.total === 1 ? '' : 's'}${status ? ' with this status' : ''}` : undefined}
      action={
        <SelectInput
          size="sm"
          aria-label="Filter orders by status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="w-auto"
        />
      }
    >
      {query.isError && !query.data ? (
        <p role="alert" className="px-4 py-6 text-sm text-red-600">
          {parseApiError(query.error, 'Could not load orders.').message}
        </p>
      ) : !query.isPending && orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title={status ? 'No orders with this status' : 'No orders yet'} text={status ? 'Pick another status.' : 'Orders this customer places will show here.'} />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className={cn('w-full min-w-[640px] text-left text-sm transition-opacity', query.isPlaceholderData && 'opacity-60')}>
              <thead className="border-b border-slate-200 bg-slate-50">
                <tr>
                  <Th>Order</Th>
                  <Th>Items</Th>
                  <Th>Status</Th>
                  <Th>Payment</Th>
                  <Th align="right">Total</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {query.isPending ? (
                  <SkeletonRows columns={5} />
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-3 py-2">
                        <Link to={`/orders/${order.id}`} className="font-semibold text-primary-600 hover:text-primary-700">
                          #{order.orderNumber}
                        </Link>
                        <p className="text-[11px] text-slate-500">{formatDateTime(order.createdAt)}</p>
                      </td>
                      <td className="max-w-56 px-3 py-2">
                        <p className="truncate text-slate-700" title={order.items.map((item) => `${item.quantity}× ${item.productName}`).join(', ')}>
                          {order.items[0] ? `${order.items[0].quantity}× ${order.items[0].productName}` : '—'}
                        </p>
                        {order.items.length > 1 && <p className="text-[11px] text-slate-500">+{order.items.length - 1} more</p>}
                      </td>
                      <td className="px-3 py-2">
                        <StatusPill label={order.statusLabel} color={order.statusColor} />
                      </td>
                      <td className="px-3 py-2 text-slate-600">{methodName(order.paymentMethod)}</td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-slate-900">{formatMoney(order.total)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {meta && meta.total > PAGE_SIZES[0] && (
            <Pagination
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={limit}
              onPage={setPage}
              onLimit={(next) => {
                setLimit(next);
                setPage(1);
              }}
            />
          )}
        </>
      )}
    </Panel>
  );
}