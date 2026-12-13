import { Star } from 'lucide-react';

/** Five stars filled to the nearest half. Pass `count` to append "(12)". */
export default function Stars({ value = 0, count, size = 14 }) {
  const rounded = Math.round(value * 2) / 2;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-soft" aria-label={`${value.toFixed(1)} out of 5`}>
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className="relative inline-flex">
            <Star width={size} height={size} className="text-line-strong" />
            {rounded >= star - 0.5 && (
              <span className="absolute inset-0 overflow-hidden" style={{ width: rounded >= star ? '100%' : '50%' }}>
                <Star width={size} height={size} className="fill-warn text-warn" />
              </span>
            )}
          </span>
        ))}
      </span>
      {count !== undefined && <span className="text-ink-faint">({count})</span>}
    </span>
  );
}