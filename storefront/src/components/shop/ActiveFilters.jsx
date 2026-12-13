import { X } from 'lucide-react';
import useMoney from '@/hooks/useMoney';

/** Removable chips for every filter that is currently applied. */
export default function ActiveFilters({ filters, onChange, onClear }) {
  const money = useMoney();

  const chips = [
    filters.q && { key: 'q', label: `“${filters.q}”`, remove: { q: '' } },
    (filters.min || filters.max) && {
      key: 'price',
      label: filters.min && filters.max ? `${money(filters.min)} – ${money(filters.max)}` : filters.min ? `From ${money(filters.min)}` : `Up to ${money(filters.max)}`,
      remove: { min: '', max: '' },
    },
    filters.stock && { key: 'stock', label: 'In stock', remove: { stock: false } },
    filters.sale && { key: 'sale', label: 'On sale', remove: { sale: false } },
    filters.featured && { key: 'featured', label: 'Featured', remove: { featured: false } },
    filters.rating && { key: 'rating', label: `${filters.rating}★ & up`, remove: { rating: '' } },
  ].filter(Boolean);

  if (chips.length === 0) return null;

  return (
    <div className="mb-5 flex flex-wrap items-center gap-2">
      {chips.map((chip) => (
        <button
          key={chip.key}
          type="button"
          onClick={() => onChange(chip.remove)}
          className="inline-flex h-8 items-center gap-1.5 rounded-pill border border-accent-200 bg-accent-50 pl-3 pr-2 text-xs font-semibold text-accent-ink transition-colors hover:bg-accent-100"
          aria-label={`Remove filter ${chip.label}`}
        >
          {chip.label}
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ))}
      <button type="button" onClick={() => onClear()} className="px-2 text-xs font-semibold text-ink-soft underline-offset-4 hover:text-ink hover:underline">
        Clear all
      </button>
    </div>
  );
}