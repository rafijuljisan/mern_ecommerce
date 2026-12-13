import { cn } from '@/lib/utils';
import useMoney from '@/hooks/useMoney';

/** Options grouped by attribute name ("Size", "Colour"). One option is selected across all groups. */
export default function VariantPicker({ variants, selectedId, onSelect, basePrice, error }) {
  const money = useMoney();

  const groups = variants.reduce((map, variant) => {
    const key = variant.attributeName || 'Option';
    map.set(key, [...(map.get(key) ?? []), variant]);
    return map;
  }, new Map());

  return (
    <div className="space-y-4" role="group" aria-label="Choose an option">
      {[...groups.entries()].map(([name, options]) => {
        const selected = options.find((option) => option.id === selectedId);
        return (
          <div key={name}>
            <p className="mb-2 text-sm font-bold">
              {name}
              {selected && <span className="ml-1.5 font-medium text-ink-soft">· {selected.attributeValue}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {options.map((option) => {
                const active = option.id === selectedId;
                const delta = Math.round((option.price - basePrice) * 100) / 100;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={!option.inStock}
                    aria-pressed={active}
                    onClick={() => onSelect(active ? null : option.id)}
                    className={cn('sf-vopt', active && 'is-on', !option.inStock && 'is-off')}
                  >
                    {option.image?.thumb && <img src={option.image.thumb} alt="" loading="lazy" />}
                    <span>{option.attributeValue}</span>
                    {delta !== 0 && option.inStock && <small>{delta > 0 ? `+${money(delta)}` : `−${money(Math.abs(delta))}`}</small>}
                    {!option.inStock && <small>Sold out</small>}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      {error && (
        <p className="text-sm font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}