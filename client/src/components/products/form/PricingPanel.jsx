import { Field, TextInput, ToggleRow } from '@/components/ui/fields';
import Panel from '@/components/ui/Panel';
import { formatMoney } from '@/lib/format';

export default function PricingPanel({ form, errors, update }) {
  const base = Number(form.basePrice);
  const discount = form.discountPrice === '' ? null : Number(form.discountPrice);
  const showSummary = form.basePrice !== '' && Number.isFinite(base);
  const customerPays = discount !== null && Number.isFinite(discount) && discount <= base ? discount : base;
  const percent = base > 0 ? Math.round((1 - customerPays / base) * 100) : 0;

  return (
    <Panel title="Pricing">
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Regular price" required name="basePrice" htmlFor="p-base" error={errors.basePrice}>
            <TextInput
              id="p-base"
              prefix="৳"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.basePrice}
              error={errors.basePrice}
              onChange={(event) => update({ basePrice: event.target.value })}
            />
          </Field>

          <Field label="Discount price" name="discountPrice" htmlFor="p-discount" error={errors.discountPrice} hint="Leave empty for no discount.">
            <TextInput
              id="p-discount"
              prefix="৳"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.discountPrice}
              error={errors.discountPrice}
              onChange={(event) => update({ discountPrice: event.target.value })}
            />
          </Field>
        </div>

        {showSummary && (
          <p className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Customers pay <b className="text-slate-900">{formatMoney(customerPays)}</b>
            {percent > 0 && <span className="ml-1 font-semibold text-emerald-600">({percent}% off)</span>}
          </p>
        )}

        <div className="space-y-3 border-t border-slate-100 pt-4">
          <ToggleRow
            label="Flash sale"
            description="A timed price that overrides the discount price and variant prices while it is live."
            checked={form.flashEnabled}
            onChange={(value) => update({ flashEnabled: value })}
          />

          {form.flashEnabled && (
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Flash price" required name="flashPrice" htmlFor="p-flash-price" error={errors.flashPrice}>
                <TextInput
                  id="p-flash-price"
                  prefix="৳"
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={form.flashPrice}
                  error={errors.flashPrice}
                  onChange={(event) => update({ flashPrice: event.target.value })}
                />
              </Field>

              <Field label="Starts" name="flashStartsAt" htmlFor="p-flash-start" error={errors.flashStartsAt} hint="Empty = never goes live.">
                <TextInput
                  id="p-flash-start"
                  type="datetime-local"
                  value={form.flashStartsAt}
                  error={errors.flashStartsAt}
                  onChange={(event) => update({ flashStartsAt: event.target.value })}
                />
              </Field>

              <Field label="Ends" required name="flashEndsAt" htmlFor="p-flash-end" error={errors.flashEndsAt}>
                <TextInput
                  id="p-flash-end"
                  type="datetime-local"
                  value={form.flashEndsAt}
                  error={errors.flashEndsAt}
                  onChange={(event) => update({ flashEndsAt: event.target.value })}
                />
              </Field>
            </div>
          )}
        </div>
      </div>
    </Panel>
  );
}