import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { categoryLabel } from '@/api/categories';
import { Checkbox, Field, SelectInput, TextInput, ToggleRow } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import TagInput from '@/components/ui/TagInput';
import { PRODUCT_STATUSES } from '@/config/products';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

export function PublishPanel({ form, errors, update, product, canDelete, onDelete }) {
  const live = form.isActive && form.status === 'published';

  return (
    <Panel title="Publishing">
      <div className="space-y-4">
        <Field label="Status" name="status" htmlFor="p-status" hint="Only published, visible products appear in the store.">
          <SelectInput id="p-status" options={PRODUCT_STATUSES} value={form.status} onChange={(e) => update({ status: e.target.value })} />
        </Field>

        <ToggleRow label="Visible in store" description="Switch off to hide it everywhere without changing its status." checked={form.isActive} onChange={(value) => update({ isActive: value })} />
        <ToggleRow label="Featured" description="Shown first on the home page and in listings." checked={form.isFeatured} onChange={(value) => update({ isFeatured: value })} />
        <ToggleRow label="Has landing page" description="Marks that this product has its own landing page." checked={form.hasLandingPage} onChange={(value) => update({ hasLandingPage: value })} />

        <Field label="Sort order" name="sortOrder" htmlFor="p-sort" error={errors.sortOrder} hint="Lower numbers come first.">
          <TextInput id="p-sort" type="number" min="0" step="1" value={form.sortOrder} error={errors.sortOrder} onChange={(e) => update({ sortOrder: e.target.value })} />
        </Field>

        <p className={cn('rounded px-2.5 py-2 text-xs font-medium', live ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800')}>
          {live ? 'This product is live in the store.' : 'This product is hidden from the store.'}
        </p>

        {product && (
          <dl className="space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <div className="flex justify-between gap-2">
              <dt>Created</dt>
              <dd className="font-medium text-slate-700">{formatDateTime(product.createdAt)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt>Last updated</dt>
              <dd className="font-medium text-slate-700">{formatDateTime(product.updatedAt)}</dd>
            </div>
          </dl>
        )}

        {canDelete && product && (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 transition hover:text-red-700"
          >
            <Trash2 className="size-3.5" aria-hidden="true" />
            Delete product
          </button>
        )}
      </div>
    </Panel>
  );
}

export function OrganizationPanel({ form, errors, update, categories, categoriesLoading }) {
  const [search, setSearch] = useState('');

  const extras = useMemo(
    () => categories.filter((category) => category.name.toLowerCase().includes(search.trim().toLowerCase())),
    [categories, search]
  );

  const toggleExtra = (id) =>
    update((current) => ({
      extraCategoryIds: current.extraCategoryIds.includes(id) ? current.extraCategoryIds.filter((item) => item !== id) : [...current.extraCategoryIds, id],
    }));

  const categoryOptions = [{ value: '', label: categoriesLoading ? 'Loading…' : 'Choose a category' }, ...categories.map((c) => ({ value: c.id, label: categoryLabel(c) }))];

  return (
    <Panel title="Organization">
      <div className="space-y-4">
        <Field label="Category" required name="categoryId" htmlFor="p-category" error={errors.categoryId}>
          <SelectInput id="p-category" options={categoryOptions} value={form.categoryId} error={errors.categoryId} onChange={(e) => update({ categoryId: e.target.value })} />
        </Field>

        {!categoriesLoading && categories.length === 0 && (
          <p className="rounded bg-amber-50 px-2.5 py-2 text-xs font-medium text-amber-800">No categories exist yet. Create one first (the Categories page is the next step).</p>
        )}

        {categories.length > 1 && (
          <Field label="Also show in" hint="Additional categories this product appears in.">
            {categories.length > 8 && (
              <TextInput size="sm" className="mb-1.5" placeholder="Filter categories…" aria-label="Filter categories" value={search} onChange={(e) => setSearch(e.target.value)} />
            )}
            <ul className="max-h-40 space-y-0.5 overflow-y-auto rounded border border-slate-200 p-1.5">
              {extras.map((category) => {
                const isMain = category.id === form.categoryId;

                return (
                  <li key={category.id} style={{ paddingLeft: category.depth * 14 }}>
                    <label className={cn('flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-slate-50', isMain && 'cursor-not-allowed opacity-50')}>
                      <Checkbox checked={isMain || form.extraCategoryIds.includes(category.id)} disabled={isMain} onChange={() => toggleExtra(category.id)} />
                      <span className="truncate text-slate-700">{category.name}</span>
                    </label>
                  </li>
                );
              })}
              {extras.length === 0 && <li className="px-1.5 py-1 text-xs text-slate-400">No match.</li>}
            </ul>
          </Field>
        )}

        <Field label="Tags" name="tags" htmlFor="p-tags" error={errors.tags} hint="Press Enter or comma to add. Used by search and filters.">
          <TagInput id="p-tags" value={form.tags} error={errors.tags} onChange={(tags) => update({ tags })} />
        </Field>
      </div>
    </Panel>
  );
}

export function ShippingPanel({ form, errors, update }) {
  return (
    <Panel title="Shipping">
      <div className="space-y-4">
        <ToggleRow label="Free shipping" description="When every item in an order has this on, delivery is free." checked={form.isFreeShipping} onChange={(value) => update({ isFreeShipping: value })} />

        <Field label="Weight" name="weightGrams" htmlFor="p-weight" error={errors.weightGrams} hint="Used for weight-based delivery charges.">
          <TextInput id="p-weight" suffix="g" type="number" min="0" step="1" inputMode="numeric" value={form.weightGrams} error={errors.weightGrams} onChange={(e) => update({ weightGrams: e.target.value })} />
        </Field>
      </div>
    </Panel>
  );
}