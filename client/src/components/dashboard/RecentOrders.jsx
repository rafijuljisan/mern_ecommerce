import { Eye } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Card } from '@/components/ui/Card';
import StatusPill from '@/components/ui/StatusPill';
import { formatDateTime, formatMoney, methodLabel } from '@/lib/format';

const HEADERS = ['Order', 'Time', 'Customer', 'Method', 'Amount', 'Status', ''];

export default function RecentOrders({ orders }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <h2 className="text-sm font-semibold text-slate-900">Recent orders</h2>
        <Link to="/orders" className="rounded-lg bg-primary-50 px-3 py-1.5 text-xs font-bold text-primary-600 transition hover:text-primary-800">
          View all
        </Link>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left">
          <thead className="bg-slate-50/70">
            <tr>
              {HEADERS.map((header, index) => (
                <th
                  key={header || `col-${index}`}
                  scope="col"
                  className="whitespace-nowrap px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400"
                >
                  {header}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-50">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={HEADERS.length} className="px-5 py-12 text-center text-sm font-medium text-slate-400">
                  No recent orders.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="transition-colors hover:bg-slate-50/60">
                  <td className="px-5 py-3.5">
                    <Link to={`/orders/${order.id}`} className="text-sm font-extrabold text-slate-900 transition hover:text-primary-600">
                      #{order.orderNumber}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-slate-400">{order.itemsCount} item(s)</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-xs font-medium text-slate-500">{formatDateTime(order.createdAt)}</td>
                  <td className="px-5 py-3.5">
                    <p className="text-sm font-semibold text-slate-800">{order.customerName}</p>
                    {order.customerEmail && <p className="text-[11px] text-slate-500">{order.customerEmail}</p>}
                  </td>
                  <td className="px-5 py-3.5 text-sm font-medium text-slate-700">{order.paymentMethod ? methodLabel(order.paymentMethod) : '—'}</td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-sm font-extrabold text-primary-600">{formatMoney(order.total)}</td>
                  <td className="px-5 py-3.5">
                    <StatusPill label={order.statusLabel} color={order.statusColor} />
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <Link
                      to={`/orders/${order.id}`}
                      aria-label={`View order ${order.orderNumber}`}
                      className="inline-flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-primary-50 hover:text-primary-600"
                    >
                      <Eye className="size-4" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}