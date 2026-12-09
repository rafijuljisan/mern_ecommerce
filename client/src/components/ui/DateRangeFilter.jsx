import { DATE_PRESETS } from '@/lib/dates';
import { cn } from '@/lib/utils';

const inputClass =
  'h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15';

/** From / to date inputs (Dhaka days) with one-click presets. onChange(from, to). */
export default function DateRangeFilter({ from = '', to = '', onChange }) {
  const activePreset = DATE_PRESETS.find((preset) => {
    const [presetFrom, presetTo] = preset.range();
    return presetFrom === from && presetTo === to;
  });

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {DATE_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            onClick={() => onChange(...preset.range())}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition',
              activePreset?.id === preset.id
                ? 'bg-primary-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
            )}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <input
          type="date"
          aria-label="From date"
          className={inputClass}
          value={from}
          max={to || undefined}
          onChange={(event) => onChange(event.target.value, to)}
        />
        <input
          type="date"
          aria-label="To date"
          className={inputClass}
          value={to}
          min={from || undefined}
          onChange={(event) => onChange(from, event.target.value)}
        />
      </div>
    </div>
  );
}