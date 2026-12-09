import { ChevronDown, ChevronUp, CornerDownRight, FolderPlus, ImageOff, Pencil, Trash2 } from 'lucide-react';
import { Toggle } from '@/components/ui/fields';
import { assetUrl } from '@/lib/assets';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const COLUMNS = [
  { key: 'name', label: 'Category' },
  { key: 'products', label: 'Products', align: 'right' },
  { key: 'menu', label: 'On menu', align: 'center' },
  { key: 'active', label: 'Active', align: 'center' },
  { key: 'order', label: 'Order', align: 'center' },
];

const alignClass = { right: 'text-right', center: 'text-center' };

function SkeletonRows() {
  return Array.from({ length: 8 }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: COLUMNS.length + 1 }, (_, cell) => (
        <td key={cell} className="px-3 py-2.5">
          <div className="h-4 w-full max-w-[7rem] animate-pulse rounded bg-slate-200/70" />
        </td>
      ))}
    </tr>
  ));
}

const iconButton = 'rounded p-1.5 text-slate-400 transition disabled:cursor-not-allowed disabled:opacity-40';

export default function CategoriesTable({
  rows,
  loading,
  dimmed,
  canCreate,
  canEdit,
  canDelete,
  reordering,
  isPending,
  onToggle,
  onMove,
  onAddChild,
  onEdit,
  onDelete,
}) {
  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[820px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                scope="col"
                className={cn(
                  'whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500',
                  alignClass[column.align]
                )}
              >
                {column.label}
              </th>
            ))}
            <th scope="col" className="w-28 px-3 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows />
          ) : (
            rows.map((row) => {
              const thumb = assetUrl(row.image, 'thumb');

              return (
                <tr key={row.id} className="transition-colors hover:bg-slate-50">
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2.5" style={{ paddingLeft: row.depth * 24 }}>
                      {row.depth > 0 && <CornerDownRight className="size-4 shrink-0 text-slate-300" aria-hidden="true" />}

                      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-50">
                        {thumb ? (
                          <img src={thumb} alt="" loading="lazy" className="size-full object-cover" />
                        ) : (
                          <ImageOff className="size-4 text-slate-300" aria-hidden="true" />
                        )}
                      </span>

                      <div className="min-w-0">
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => onEdit(row)}
                            className={cn(
                              'block max-w-[18rem] truncate text-left font-semibold hover:text-primary-600',
                              row.isActive ? 'text-slate-900' : 'text-slate-400'
                            )}
                          >
                            {row.name}
                          </button>
                        ) : (
                          <span className={cn('block max-w-[18rem] truncate font-semibold', row.isActive ? 'text-slate-900' : 'text-slate-400')}>
                            {row.name}
                          </span>
                        )}
                        <span className="block max-w-[18rem] truncate font-mono text-[11px] text-slate-400">/{row.slug}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-1.5 text-right tabular-nums text-slate-600">{formatNumber(row.productsCount)}</td>

                  <td className="px-3 py-1.5 text-center">
                    <Toggle
                      size="sm"
                      label={`Show ${row.name} on the menu`}
                      checked={row.showOnMenu}
                      disabled={!canEdit || isPending(row.id, 'showOnMenu')}
                      onChange={() => onToggle(row, 'showOnMenu')}
                    />
                  </td>

                  <td className="px-3 py-1.5 text-center">
                    <Toggle
                      size="sm"
                      label={`${row.name} active`}
                      checked={row.isActive}
                      disabled={!canEdit || isPending(row.id, 'isActive')}
                      onChange={() => onToggle(row, 'isActive')}
                    />
                  </td>

                  <td className="px-3 py-1.5 text-center">
                    {canEdit ? (
                      <div className="inline-flex items-center">
                        <button
                          type="button"
                          aria-label={`Move ${row.name} up`}
                          disabled={reordering || row.index === 0}
                          onClick={() => onMove(row, -1)}
                          className={cn(iconButton, 'hover:bg-slate-100 hover:text-slate-700')}
                        >
                          <ChevronUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${row.name} down`}
                          disabled={reordering || row.index === row.siblingCount - 1}
                          onClick={() => onMove(row, 1)}
                          className={cn(iconButton, 'hover:bg-slate-100 hover:text-slate-700')}
                        >
                          <ChevronDown className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>

                  <td className="px-3 py-1.5">
                    <div className="flex items-center justify-end gap-0.5">
                      {canCreate && (
                        <button
                          type="button"
                          onClick={() => onAddChild(row)}
                          aria-label={`Add a sub-category inside ${row.name}`}
                          title="Add sub-category"
                          className={cn(iconButton, 'hover:bg-slate-100 hover:text-primary-600')}
                        >
                          <FolderPlus className="size-4" aria-hidden="true" />
                        </button>
                      )}
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onEdit(row)}
                          aria-label={`Edit ${row.name}`}
                          className={cn(iconButton, 'hover:bg-slate-100 hover:text-primary-600')}
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(row)}
                          aria-label={`Delete ${row.name}`}
                          className={cn(iconButton, 'hover:bg-red-50 hover:text-red-600')}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </div>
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