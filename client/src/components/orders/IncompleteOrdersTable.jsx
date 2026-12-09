import { Ban, Eye, Phone, Trash2 } from 'lucide-react';
import { SkeletonRows, Th } from '@/components/ui/TableParts';
import { SelectInput } from '@/components/ui/fields';
import Tag from '@/components/ui/Tag';
import { CALL_STATUS_BY_VALUE, CALL_STATUS_GROUPS, sourceLabel } from '@/config/incomplete';
import { formatDateTime, formatMoney, formatNumber, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';

const iconButton = 'rounded p-1.5 text-slate-400 transition disabled:cursor-not-allowed disabled:opacity-40';

const ago = (iso) => {
  const text = timeAgo(iso);
  return text === 'now' ? 'Just now' : `${text} ago`;
};

function itemsSummary(items) {
  if (!items?.length) return null;

  const first = items[0];
  const more = items.length - 1;

  return (
    <>
      <span className="block max-w-[14rem] truncate text-slate-800">
        {first.name} <span className="text-slate-400">×{first.quantity ?? 1}</span>
      </span>
      {more > 0 && (
        <span className="text-[11px] text-slate-400">
          +{more} more item{more === 1 ? '' : 's'}
        </span>
      )}
    </>
  );
}

function CallStatusSelect({ order, disabled, onChange }) {
  const current = order.callStatus.key;
  const known = Boolean(CALL_STATUS_BY_VALUE[current]);

  return (
    <SelectInput
      size="sm"
      className="w-44"
      aria-label={`Contact status for ${order.name}`}
      value={current}
      disabled={disabled}
      onChange={(event) => onChange(order, event.target.value)}
    >
      {!known && <option value={current}>{order.callStatus.label ?? current}</option>}
      {CALL_STATUS_GROUPS.map((group) => (
        <optgroup key={group.label} label={group.label}>
          {group.options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </optgroup>
      ))}
    </SelectInput>
  );
}

export default function IncompleteOrdersTable({ orders, loading, dimmed, canEdit, isPending, onCallStatus, onView, onAbandon, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[1000px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Customer</Th>
            <Th>Cart</Th>
            <Th align="right">Amount</Th>
            <Th>Source</Th>
            <Th align="center">Attempts</Th>
            <Th>Contact status</Th>
            <Th>Last activity</Th>
            <Th className="w-28" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={8} rows={8} />
          ) : (
            orders.map((order) => (
              <tr key={order.id} className="align-top transition-colors hover:bg-slate-50">
                <td className="px-3 py-2">
                  <button type="button" onClick={() => onView(order)} className="block max-w-[14rem] truncate text-left font-semibold text-slate-900 hover:text-primary-600">
                    {order.name}
                  </button>
                  <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1 font-mono text-xs text-slate-500 hover:text-primary-600">
                    <Phone className="size-3" aria-hidden="true" />
                    {order.phone}
                  </a>
                  {order.failedReason && (
                    <p className="mt-0.5 max-w-[14rem] truncate text-[11px] text-red-600" title={order.failedReason}>
                      {order.failedReason}
                    </p>
                  )}
                </td>

                <td className="px-3 py-2 text-xs">{itemsSummary(order.items) ?? <span className="text-slate-300">No items saved</span>}</td>

                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                  {order.total != null ? <span className="font-semibold text-slate-900">{formatMoney(order.total)}</span> : <span className="text-slate-300">—</span>}
                </td>

                <td className="px-3 py-2">
                  <span className="block text-xs text-slate-700">{sourceLabel(order.source)}</span>
                  <span className="block text-[11px] text-slate-400">{order.trafficSourceLabel}</span>
                </td>

                <td className="px-3 py-2 text-center tabular-nums text-slate-600">{formatNumber(order.attempts)}</td>

                <td className="px-3 py-2">
                  <div className="flex flex-col items-start gap-1">
                    <CallStatusSelect order={order} disabled={!canEdit || isPending(order.id)} onChange={onCallStatus} />
                    {order.status === 'abandoned' && <Tag color="slate">Abandoned</Tag>}
                  </div>
                </td>

                <td className="whitespace-nowrap px-3 py-2">
                  <span className="block text-xs text-slate-700">{ago(order.lastActivityAt)}</span>
                  <span className="block text-[11px] text-slate-400">{formatDateTime(order.lastActivityAt)}</span>
                </td>

                <td className="px-3 py-2">
                  <div className="flex items-center justify-end gap-0.5">
                    <button
                      type="button"
                      onClick={() => onView(order)}
                      aria-label={`View ${order.name}`}
                      className={cn(iconButton, 'hover:bg-slate-100 hover:text-primary-600')}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                    </button>

                    {canEdit && order.status !== 'abandoned' && (
                      <button
                        type="button"
                        onClick={() => onAbandon(order)}
                        aria-label={`Mark ${order.name} as abandoned`}
                        title="Mark as abandoned"
                        className={cn(iconButton, 'hover:bg-amber-50 hover:text-amber-600')}
                      >
                        <Ban className="size-4" aria-hidden="true" />
                      </button>
                    )}

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => onDelete(order)}
                        aria-label={`Delete ${order.name}`}
                        className={cn(iconButton, 'hover:bg-red-50 hover:text-red-600')}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}