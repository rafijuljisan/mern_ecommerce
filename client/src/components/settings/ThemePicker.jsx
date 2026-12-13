import { Check } from 'lucide-react';
import Button from '@/components/ui/Button';
import { THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';

function ThemeOption({ theme, selected, disabled, onSelect }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={() => onSelect(theme.id)}
      className={cn(
        'relative flex flex-col items-center gap-2 rounded-xl border-2 px-3 py-4 text-center transition',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        selected ? 'border-primary-600 bg-primary-50' : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
      )}
    >
      <span className="size-9 rounded-full shadow-sm ring-1 ring-black/5" style={{ background: theme.swatch }} aria-hidden="true" />
      <span className="text-xs font-semibold text-slate-700">{theme.label}</span>
      {selected && (
        <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary-600 text-white">
          <Check className="size-3" aria-hidden="true" />
        </span>
      )}
    </button>
  );
}

export default function ThemePicker({ value, onChange, disabled }) {
  const colors = THEMES.filter((theme) => theme.kind === 'color');
  const premium = THEMES.filter((theme) => theme.kind === 'premium');

  return (
    <div className="space-y-5 px-5 py-5">
      <p className="rounded-lg bg-primary-50 px-3.5 py-2.5 text-sm text-primary-800 ring-1 ring-inset ring-primary-200">
        One theme for the whole store: this admin panel and your storefront both follow it. Pick one, then press Save.
      </p>

      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Brand colours</p>
        <div role="radiogroup" aria-label="Brand colour" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {colors.map((theme) => (
            <ThemeOption key={theme.id} theme={theme} selected={value === theme.id} disabled={disabled} onSelect={onChange} />
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Premium storefront themes</p>
        <div role="radiogroup" aria-label="Premium theme" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {premium.map((theme) => (
            <ThemeOption key={theme.id} theme={theme} selected={value === theme.id} disabled={disabled} onSelect={onChange} />
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Premium themes also set the storefront’s layout style, colour mode, font and corners. This admin follows their accent colour.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Live preview</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" disabled>
            Primary action
          </Button>
          <span className="rounded-full bg-primary-50 px-2.5 py-1 text-xs font-semibold text-primary-700 ring-1 ring-inset ring-primary-200">
            Badge
          </span>
          <span className="h-2 w-32 overflow-hidden rounded-full bg-slate-200">
            <span className="block h-full w-2/3 rounded-full bg-primary-600" />
          </span>
          <span className="text-sm font-semibold text-primary-600">Link text</span>
        </div>
      </div>
    </div>
  );
}