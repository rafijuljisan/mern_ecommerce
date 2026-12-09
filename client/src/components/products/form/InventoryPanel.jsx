import { Field, TextInput, ToggleRow } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import { formatNumber } from '@/lib/format';

export default function InventoryPanel({ form, errors, update }) {
  const hasVariants = form.variants.length > 0;
  const derived = form.variants.reduce((sum, variant) => (variant.trackStock ? sum + Math.max(0, Number(variant.stockQuantity) || 0) : sum), 0);

  return (
    <Panel title="Inventory">
      <div className="space-y-4">
        <ToggleRow
          label="Track stock"
          description="When off, the product can always be ordered."
          checked={form.trackStock}
          onChange={(value) => update({ trackStock: value })}
        />

        {form.trackStock && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Stock quantity"
              name="stockQuantity"
              htmlFor="p-stock"
              error={errors.stockQuantity}
              hint={hasVariants ? 'Calculated from the variants below.' : undefined}
            >
              <TextInput
                id="p-stock"
                type="number"
                step="1"
                inputMode="numeric"
                value={hasVariants ? String(derived) : form.stockQuantity}
                disabled={hasVariants}
                error={errors.stockQuantity}
                onChange={(event) => update({ stockQuantity: event.target.value })}
              />
            </Field>

            <Field label="Low stock alert at" name="lowStockThreshold" htmlFor="p-low" error={errors.lowStockThreshold} hint="Shown as “Low” at or below this number.">
              <TextInput
                id="p-low"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={form.lowStockThreshold}
                error={errors.lowStockThreshold}
                onChange={(event) => update({ lowStockThreshold: event.target.value })}
              />
            </Field>
          </div>
        )}

        {hasVariants && form.trackStock && <p className="text-xs text-slate-500">Total across variants: {formatNumber(derived)} units.</p>}
      </div>
    </Panel>
  );
}