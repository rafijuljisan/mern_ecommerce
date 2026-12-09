import { RowActions, SkeletonRows, Th } from '@/components/ui/TableParts';
import { Toggle } from '@/components/ui/fields';
import Tag from '@/components/ui/Tag';
import { COURIER_LABELS } from '@/config/shipping';
import { formatMoney } from '@/lib/format';
import { cn } from '@/lib/utils';

export default function ZonesTable({ zones, loading, canEdit, canDelete, isPending, onToggle, onEdit, onDelete }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <Th>Zone</Th>
            <Th align="right">Base charge</Th>
            <Th align="right">Per kg</Th>
            <Th align="right">Free above</Th>
            <Th>Courier</Th>
            <Th align="center">Order</Th>
            <Th align="center">Active</Th>
            <Th className="w-20" />
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows columns={8} />
          ) : (
            zones.map((zone) => (
              <tr key={zone.id} className="transition-colors hover:bg-slate-50">
                <td className="px-3 py-2">
                  {canEdit ? (
                    <button
                      type="button"
                      onClick={() => onEdit(zone)}
                      className={cn('block max-w-[16rem] truncate text-left font-semibold hover:text-primary-600', zone.isActive ? 'text-slate-900' : 'text-slate-400')}
                    >
                      {zone.name}
                    </button>
                  ) : (
                    <span className={cn('block max-w-[16rem] truncate font-semibold', zone.isActive ? 'text-slate-900' : 'text-slate-400')}>{zone.name}</span>
                  )}
                  <span className="block max-w-[16rem] truncate font-mono text-[11px] text-slate-400">{zone.slug}</span>
                </td>

                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-900">{formatMoney(zone.baseCharge)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-600">{formatMoney(zone.perKgCharge)}</td>

                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-slate-600">
                  {zone.freeAbove != null ? formatMoney(zone.freeAbove) : <span className="text-slate-300">—</span>}
                </td>

                <td className="px-3 py-2">
                  {zone.defaultCourier ? <Tag color="blue">{COURIER_LABELS[zone.defaultCourier] ?? zone.defaultCourier}</Tag> : <span className="text-slate-300">—</span>}
                </td>

                <td className="px-3 py-2 text-center tabular-nums text-slate-600">{zone.sortOrder}</td>

                <td className="px-3 py-2 text-center">
                  <Toggle
                    size="sm"
                    label={`${zone.name} active`}
                    checked={zone.isActive}
                    disabled={!canEdit || isPending(zone.id, 'isActive')}
                    onChange={() => onToggle(zone, 'isActive')}
                  />
                </td>

                <td className="px-3 py-2">
                  <RowActions name={zone.name} canEdit={canEdit} canDelete={canDelete} onEdit={() => onEdit(zone)} onDelete={() => onDelete(zone)} />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}