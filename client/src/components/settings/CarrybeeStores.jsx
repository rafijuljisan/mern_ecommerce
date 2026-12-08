import { Plus, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Input } from '@/components/settings/controls';
import { cn } from '@/lib/utils';

export default function CarrybeeStores({ value, onChange, error, disabled }) {
  const { stores, defaultIndex } = value;

  const update = (index, patch) =>
    onChange({ stores: stores.map((store, i) => (i === index ? { ...store, ...patch } : store)), defaultIndex });

  const add = () => onChange({ stores: [...stores, { name: '', store_id: '' }], defaultIndex });

  const remove = (index) => {
    let nextDefault = defaultIndex;
    if (index === defaultIndex) nextDefault = 0;
    else if (index < defaultIndex) nextDefault = defaultIndex - 1;

    onChange({ stores: stores.filter((_, i) => i !== index), defaultIndex: nextDefault });
  };

  return (
    <div className="space-y-3 px-5 py-4">
      {stores.length === 0 ? (
        <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50/60 px-4 py-6 text-center text-sm text-amber-800">
          No pickup stores yet. Add the Store ID from your Carrybee dashboard to start booking parcels.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {stores.map((store, index) => {
            const isDefault = index === defaultIndex;

            return (
              <li
                key={index}
                className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] sm:items-center"
              >
                <Input
                  aria-label={`Store ${index + 1} name`}
                  placeholder="Store name (e.g. Dhaka warehouse)"
                  value={store.name}
                  disabled={disabled}
                  onChange={(event) => update(index, { name: event.target.value })}
                />
                <Input
                  aria-label={`Store ${index + 1} ID`}
                  placeholder="Carrybee store ID"
                  className="font-mono"
                  value={store.store_id}
                  disabled={disabled}
                  onChange={(event) => update(index, { store_id: event.target.value })}
                />

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => onChange({ stores, defaultIndex: index })}
                  aria-pressed={isDefault}
                  className={cn(
                    'h-10 rounded-lg border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60',
                    isDefault
                      ? 'border-primary-600 bg-primary-600 text-white'
                      : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
                  )}
                >
                  {isDefault ? 'Default' : 'Make default'}
                </button>

                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => remove(index)}
                  aria-label={`Remove store ${index + 1}`}
                  className="flex size-10 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Trash2 className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-slate-500">The default store is preselected whenever you book a parcel.</p>
        <Button variant="secondary" size="sm" onClick={add} disabled={disabled || stores.length >= 20}>
          <Plus className="size-4" aria-hidden="true" />
          Add store
        </Button>
      </div>
    </div>
  );
}