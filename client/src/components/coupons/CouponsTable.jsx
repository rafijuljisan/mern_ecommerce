import { RowActions, SkeletonRows, Th } from '@/components/ui/TableParts';
import { Toggle } from '@/components/ui/fields';
import Tag from '@/components/ui/Tag';
import { formatDay, isExpired } from '@/config/coupons';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

const discountLabel = (coupon) => (coupon.type === 'percent' ? `${Number(coupon.value)}%` : formatMoney(coupon.value));

export default function CouponsTable({ coupons, loading, dimmed, canEdit, canDelete, isPending, onToggle, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[760px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Code</Th>
            <Th align="right">Discount</Th>
            <Th align="right">Min. spend</Th>
            <Th>Expires</Th>
            <Th align="center">Active</Th>
            <Th className="w-20" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={6} />
          ) : (
            coupons.map((coupon) => {
              const expired = isExpired(coupon);

              return (
                <tr key={coupon.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-3 py-2">
                    {canEdit ? (
                      <button
                        type="button"
                        onClick={() => onEdit(coupon)}
                        className={cn('font-mono text-sm font-bold tracking-wide hover:text-primary-600', coupon.isActive && !expired ? 'text-slate-900' : 'text-slate-400')}
                      >
                        {coupon.code}
                      </button>
                    ) : (
                      <span className="font-mono text-sm font-bold tracking-wide text-slate-900">{coupon.code}</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    <span className="font-semibold text-slate-900">{discountLabel(coupon)}</span>
                    <span className="ml-1.5 text-[11px] text-slate-400">{coupon.type === 'percent' ? 'off' : 'flat'}</span>
                  </td>

                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-600">
                    {coupon.minSpend != null ? formatMoney(coupon.minSpend) : <span className="text-slate-300">—</span>}
                  </td>

                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">
                    {coupon.expiresOn ? (
                      <span className="inline-flex items-center gap-1.5">
                        {formatDay(coupon.expiresOn)}
                        {expired && <Tag color="red">Expired</Tag>}
                      </span>
                    ) : (
                      <span className="text-slate-400">Never</span>
                    )}
                  </td>

                  <td className="px-3 py-2 text-center">
                    <Toggle
                      size="sm"
                      label={`Coupon ${coupon.code} active`}
                      checked={coupon.isActive}
                      disabled={!canEdit || isPending(coupon.id, 'isActive')}
                      onChange={() => onToggle(coupon, 'isActive')}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <RowActions
                      name={`coupon ${coupon.code}`}
                      canEdit={canEdit}
                      canDelete={canDelete}
                      onEdit={() => onEdit(coupon)}
                      onDelete={() => onDelete(coupon)}
                    />
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}