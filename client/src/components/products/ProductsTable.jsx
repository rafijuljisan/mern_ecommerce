import { ArrowDown, ArrowUp, ImageOff, Pencil, Star, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Checkbox, Toggle } from '@/components/ui/fields';
import Tag from '@/components/ui/Tag';
import { STATUS_BY_VALUE, STOCK_STATES } from '@/config/products';
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';

const COLUMNS = [
  { key: 'name', label: 'Product', sort: 'name' },
  { key: 'category', label: 'Category' },
  { key: 'price', label: 'Price', sort: 'basePrice', align: 'right' },
  { key: 'stock', label: 'Stock', sort: 'stockQuantity' },
  { key: 'status', label: 'Status' },
  { key: 'visible', label: 'Visible', align: 'center' },
  { key: 'featured', label: 'Featured', align: 'center' },
  { key: 'added', label: 'Added', sort: 'createdAt' },
];

const alignClass = { right: 'text-right', center: 'text-center' };

function SortTh({ column, sortKey, order, onSort }) {
  const active = column.sort && sortKey === column.sort;
  const Arrow = order === 'asc' ? ArrowUp : ArrowDown;

  return (
    <th
      scope="col"
      aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : undefined}
      className={cn('whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500', alignClass[column.align])}
    >
      {column.sort ? (
        <button
          type="button"
          onClick={() => onSort(column.sort)}
          className={cn('inline-flex items-center gap-1 uppercase tracking-wider transition hover:text-slate-900', active && 'text-slate-900')}
        >
          {column.label}
          {active && <Arrow className="size-3" aria-hidden="true" />}
        </button>
      ) : (
        column.label
      )}
    </th>
  );
}

function SkeletonRows() {
  return Array.from({ length: 10 }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: COLUMNS.length + 2 }, (_, cell) => (
        <td key={cell} className="px-3 py-2.5">
          <div className="h-4 w-full max-w-[7rem] animate-pulse rounded bg-slate-200/70" />
        </td>
      ))}
    </tr>
  ));
}

export default function ProductsTable({
  products,
  loading,
  dimmed,
  selected,
  onToggle,
  onToggleAll,
  sortKey,
  order,
  onSort,
  canEdit,
  canDelete,
  isPending,
  onToggleActive,
  onToggleFeatured,
  onDelete,
}) {
  const allSelected = products.length > 0 && products.every((product) => selected.has(product.id));
  const someSelected = products.some((product) => selected.has(product.id));

  return (
    <div className="overflow-x-auto">
      <table className={cn('w-full min-w-[960px] text-left text-sm transition-opacity', dimmed && 'opacity-60')}>
        <thead className="border-b border-slate-200 bg-slate-50">
          <tr>
            <th scope="col" className="w-9 px-3 py-2">
              <Checkbox
                aria-label="Select all products on this page"
                checked={allSelected}
                indeterminate={someSelected && !allSelected}
                disabled={loading || products.length === 0}
                onChange={onToggleAll}
              />
            </th>
            {COLUMNS.map((column) => (
              <SortTh key={column.key} column={column} sortKey={sortKey} order={order} onSort={onSort} />
            ))}
            <th scope="col" className="w-20 px-3 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>

        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <SkeletonRows />
          ) : (
            products.map((product) => {
              const status = STATUS_BY_VALUE[product.status];
              const stock = STOCK_STATES[product.stockState] ?? STOCK_STATES.untracked;
              const onSale = product.price < product.basePrice;

              return (
                <tr key={product.id} className={cn('transition-colors hover:bg-slate-50', selected.has(product.id) && 'bg-primary-50/50')}>
                  <td className="px-3 py-1.5">
                    <Checkbox aria-label={`Select ${product.name}`} checked={selected.has(product.id)} onChange={() => onToggle(product.id)} />
                  </td>

                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-200 bg-slate-50">
                        {product.image ? (
                          <img src={product.image} alt="" loading="lazy" className="size-full object-cover" />
                        ) : (
                          <ImageOff className="size-4 text-slate-300" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        {canEdit ? (
                          <Link to={`/products/${product.id}/edit`} className="block max-w-[18rem] truncate font-semibold text-slate-900 hover:text-primary-600">
                            {product.name}
                          </Link>
                        ) : (
                          <span className="block max-w-[18rem] truncate font-semibold text-slate-900">{product.name}</span>
                        )}
                        <span className="block max-w-[18rem] truncate font-mono text-[11px] text-slate-400">/{product.slug}</span>
                      </div>
                    </div>
                  </td>

                  <td className="px-3 py-1.5 text-slate-600">{product.category?.name ?? <span className="text-slate-300">—</span>}</td>

                  <td className="whitespace-nowrap px-3 py-1.5 text-right tabular-nums">
                    <p className="font-semibold text-slate-900">{formatMoney(product.price)}</p>
                    {onSale && <p className="text-[11px] text-slate-400 line-through">{formatMoney(product.basePrice)}</p>}
                    {product.flashActive && <Tag color="orange">Flash</Tag>}
                  </td>

                  <td className="whitespace-nowrap px-3 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <Tag color={stock.color}>{stock.label}</Tag>
                      {product.stockState !== 'untracked' && <span className="text-xs tabular-nums text-slate-600">{formatNumber(product.stockQuantity)}</span>}
                    </div>
                    {product.variantsCount > 0 && (
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {product.variantsCount} variant{product.variantsCount === 1 ? '' : 's'}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-1.5">{status && <Tag color={status.color}>{status.label}</Tag>}</td>

                  <td className="px-3 py-1.5 text-center">
                    <Toggle
                      size="sm"
                      label={`${product.name} visible in store`}
                      checked={product.isActive}
                      disabled={!canEdit || isPending(product.id, 'active')}
                      onChange={() => onToggleActive(product.id)}
                    />
                  </td>

                  <td className="px-3 py-1.5 text-center">
                    <button
                      type="button"
                      aria-pressed={product.isFeatured}
                      aria-label={product.isFeatured ? `Unfeature ${product.name}` : `Feature ${product.name}`}
                      disabled={!canEdit || isPending(product.id, 'featured')}
                      onClick={() => onToggleFeatured(product.id)}
                      className="rounded p-1 text-slate-300 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Star className={cn('size-4', product.isFeatured && 'fill-amber-400 text-amber-500')} aria-hidden="true" />
                    </button>
                  </td>

                  <td className="whitespace-nowrap px-3 py-1.5 text-xs text-slate-500">{formatDateTime(product.createdAt)}</td>

                  <td className="px-3 py-1.5">
                    <div className="flex items-center justify-end gap-0.5">
                      {canEdit && (
                        <Link
                          to={`/products/${product.id}/edit`}
                          aria-label={`Edit ${product.name}`}
                          className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600"
                        >
                          <Pencil className="size-4" aria-hidden="true" />
                        </Link>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(product)}
                          aria-label={`Delete ${product.name}`}
                          className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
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