import { useNavigate } from 'react-router-dom';
import { CourierCell, FlagBadge, PaymentBadge } from '@/components/orders/OrderBadges';
import StatusPill from '@/components/ui/StatusPill';
import { Checkbox } from '@/components/ui/fields';
import { methodName } from '@/config/orders';
import { formatDateTime, formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const HEADERS = ['Order', 'Customer', 'Items', 'Payment', 'Status', 'Delivery', 'Confirmed by'];

function ItemsSummary({ items, count }) {
  if (items.length === 0) return <span className="text-slate-300">—</span>;

  const [first] = items;

  return (
    <div className="max-w-[14rem]">
      <p className="truncate text-sm text-slate-800" title={first.productName}>
        {first.productName}
        {first.variantName ? <span className="text-slate-500"> · {first.variantName}</span> : null}
      </p>
      <p className="text-[11px] text-slate-500">
        {count} {count === 1 ? 'unit' : 'units'}
        {items.length > 1 ? ` · +${items.length - 1} more` : ''}
      </p>
    </div>
  );
}

function SkeletonRows({ selectable }) {
  return Array.from({ length: 8 }, (_, row) => (
    <tr key={row}>
      {selectable && <td className="w-10 px-4 py-4" />}
      {HEADERS.map((header) => (
        <td key={header} className="px-4 py-4">
          <div className="h-4 w-full max-w-[8rem] animate-pulse rounded bg-slate-200/70" />
        </td>
      ))}
    </tr>
  ));
}

/**
 * `selected` (a Set of order ids) turns on the checkbox column together with onToggle(id) and onToggleAll().
 */
export default function OrdersTable({ orders, loading, dimmed, selected = null, onToggle, onToggleAll }) {
  const navigate = useNavigate();
  const selectable = Boolean(selected);
  const allSelected = selectable && orders.length > 0 && selected.size === orders.length;

  return (
    <div className="overflow-x-auto">
      <table className={cn('min-w-full text-left transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-100 bg-slate-50/70">
          <tr>
            {selectable && (
              <th scope="col" className="w-10 px-4 py-3">
                <Checkbox
                  aria-label="Select all orders on this page"
                  checked={allSelected}
                  indeterminate={selected.size > 0 && !allSelected}
                  disabled={loading || orders.length === 0}
                  onChange={onToggleAll}
                />
              </th>
            )}
            {HEADERS.map((header) => (
              <th key={header} scope="col" className="whitespace-nowrap px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {header}
              </th>
            ))}
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows selectable={selectable} />
          ) : (
            orders.map((order) => (
              <tr
                key={order.id}
                onClick={() => navigate(`/orders/${order.id}`)}
                className={cn('cursor-pointer transition-colors hover:bg-slate-50/80', selectable && selected.has(order.id) && 'bg-primary-50/50')}
              >
                {selectable && (
                  <td className="w-10 px-4 py-3.5" onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      aria-label={`Select order ${order.orderNumber}`}
                      checked={selected.has(order.id)}
                      onChange={() => onToggle(order.id)}
                    />
                  </td>
                )}

                <td
                  className={cn(
                    'whitespace-nowrap border-l-[3px] px-4 py-3.5',
                    order.needsAttention ? 'border-l-amber-400' : 'border-l-transparent'
                  )}
                >
                  <p className="text-sm font-bold text-slate-900">#{order.orderNumber}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{formatDateTime(order.createdAt)}</p>
                  {order.isFlagged && (
                    <div className="mt-1">
                      <FlagBadge reasons={order.flagReasons} />
                    </div>
                  )}
                </td>

                <td className="px-4 py-3.5">
                  <p className="text-sm font-semibold text-slate-800">{order.customerName}</p>
                  <p className="text-[11px] text-slate-500">
                    {[order.customerPhone, order.city].filter(Boolean).join(' · ') || '—'}
                  </p>
                </td>

                <td className="px-4 py-3.5">
                  <ItemsSummary items={order.items} count={order.itemsCount} />
                </td>

                <td className="whitespace-nowrap px-4 py-3.5">
                  <p className="text-sm font-bold text-slate-900">{formatMoney(order.total)}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">{methodName(order.paymentMethod)}</span>
                    <PaymentBadge status={order.paymentStatus} />
                  </div>
                </td>

                <td className="px-4 py-3.5">
                  <StatusPill label={order.statusLabel} color={order.statusColor} />
                  {order.status === 'scheduled' && order.shipAfter && (
                    <p className="mt-1 text-[11px] text-slate-500">Ships {formatDateTime(order.shipAfter)}</p>
                  )}
                  {order.status === 'on_hold' && order.holdReason && (
                    <p className="mt-1 max-w-[10rem] truncate text-[11px] text-slate-500" title={order.holdReason}>
                      {order.holdReason}
                    </p>
                  )}
                </td>

                <td className="px-4 py-3.5">
                  <CourierCell order={order} />
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 text-sm text-slate-600">{order.confirmedBy?.name ?? <span className="text-slate-300">—</span>}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}