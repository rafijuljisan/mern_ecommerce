import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import Switch from '@/components/ui/Switch';
import useSettings from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

const RATINGS = [
  { value: '', label: 'Any' },
  { value: '4', label: '4+' },
  { value: '3', label: '3+' },
];

function Section({ title, children }) {
  return (
    <section className="border-b border-line py-5 first:pt-0 last:border-0 last:pb-0">
      <h3 className="sf-eyebrow mb-3">{title}</h3>
      {children}
    </section>
  );
}

function PriceField({ label, value, onCommit, symbol }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  const commit = () => draft !== value && onCommit(draft.replace(/[^\d.]/g, ''));

  return (
    <label className="relative block flex-1">
      <span className="sr-only">{label}</span>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-faint">{symbol}</span>
      <input
        type="text"
        inputMode="decimal"
        value={draft}
        placeholder={label}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => event.key === 'Enter' && commit()}
        className="h-11 w-full rounded-control border border-line-strong bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
      />
    </label>
  );
}

/** Price, availability, offers and rating. Changes apply immediately (the URL updates). */
export default function FilterPanel({ filters, onChange, onClear, activeCount }) {
  const { settings } = useSettings();

  return (
    <div>
      <Section title="Price">
        <div className="flex items-center gap-2">
          <PriceField label="Min" symbol={settings.store.currency} value={filters.min} onCommit={(min) => onChange({ min })} />
          <span className="text-ink-faint" aria-hidden="true">
            –
          </span>
          <PriceField label="Max" symbol={settings.store.currency} value={filters.max} onCommit={(max) => onChange({ max })} />
        </div>
      </Section>

      <Section title="Availability & offers">
        <Switch label="In stock only" checked={filters.stock} onChange={(stock) => onChange({ stock })} />
        <Switch label="On sale" hint="Discounted products" checked={filters.sale} onChange={(sale) => onChange({ sale })} />
        <Switch label="Featured" checked={filters.featured} onChange={(featured) => onChange({ featured })} />
      </Section>

      <Section title="Customer rating">
        <div className="flex gap-1.5" role="radiogroup" aria-label="Minimum rating">
          {RATINGS.map((option) => {
            const active = filters.rating === option.value;
            return (
              <button
                key={option.value || 'any'}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onChange({ rating: option.value })}
                className={cn(
                  'inline-flex h-9 flex-1 items-center justify-center gap-1 rounded-control border text-sm font-semibold transition-colors',
                  active ? 'border-accent bg-accent-50 text-accent-ink' : 'border-line-strong bg-surface text-ink-soft hover:text-ink'
                )}
              >
                {option.value && <Star className="size-3.5 fill-warn text-warn" aria-hidden="true" />}
                {option.label}
              </button>
            );
          })}
        </div>
      </Section>

      {activeCount > 0 && (
        <button
          type="button"
          onClick={() => onClear({ keepQuery: true })}
          className="mt-5 w-full rounded-control border border-line-strong py-2.5 text-sm font-semibold text-ink-soft transition-colors hover:border-accent hover:text-accent-ink"
        >
          Reset filters
        </button>
      )}
    </div>
  );
}