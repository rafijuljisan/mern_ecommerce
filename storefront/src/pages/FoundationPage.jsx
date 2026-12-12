import { useEffect, useState } from 'react';
import { Check, RotateCcw, ShoppingBag, Truck } from 'lucide-react';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';
import { assetUrl } from '@/lib/assets';
import { cn } from '@/lib/utils';
import { applyLook, resolveLook } from '@/lib/themeEngine';
import { ACCENT_IDS, FONTS, RADII, THEME_PRESETS } from '@/lib/themes';

const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const DEV = import.meta.env.DEV;

function Chip({ label, value }) {
  return (
    <div className="rounded-control border border-line bg-sunken px-3 py-2">
      <p className="sf-eyebrow">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-ink">{value}</p>
    </div>
  );
}

function Choice({ label, value, options, onChange }) {
  return (
    <div>
      <p className="sf-eyebrow mb-2">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const active = (value ?? 'preset') === option.value;
          return (
            <button
              key={option.value}
              type="button"
              onClick={() => onChange(option.value === 'preset' ? undefined : option.value)}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-pill border px-3 text-xs font-semibold transition',
                active ? 'border-accent bg-accent text-on-accent' : 'border-line-strong bg-surface text-ink-soft hover:text-ink'
              )}
            >
              {active && <Check className="size-3" aria-hidden="true" />}
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const withPreset = (items) => [{ value: 'preset', label: 'Theme default' }, ...items];

/** Development-only: try any theme / mode / accent / font / radius without saving a setting. */
function Playground({ override, onChange, onReset }) {
  const set = (key) => (value) => onChange({ ...override, [key]: value });

  return (
    <section className="sf-panel space-y-5 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg">Look playground</h2>
          <p className="text-ink-soft">Development only. Nothing here is saved; the store settings stay untouched.</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-9 items-center gap-2 rounded-control border border-line-strong px-3 text-xs font-semibold text-ink-soft transition hover:text-ink"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      <Choice
        label="Theme"
        value={override.theme ?? 'preset'}
        options={[{ value: 'preset', label: 'Saved theme' }, ...Object.values(THEME_PRESETS).map((t) => ({ value: t.id, label: t.label }))]}
        onChange={set('theme')}
      />
      <Choice
        label="Mode"
        value={override.mode}
        options={withPreset([
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
          { value: 'auto', label: 'Follow device' },
        ])}
        onChange={set('mode')}
      />
      <Choice
        label="Accent"
        value={override.accent}
        options={withPreset(ACCENT_IDS.map((id) => ({ value: id, label: id })))}
        onChange={set('accent')}
      />
      <Choice
        label="Font"
        value={override.font}
        options={withPreset(Object.entries(FONTS).map(([id, font]) => ({ value: id, label: font.label })))}
        onChange={set('font')}
      />
      <Choice
        label="Corners"
        value={override.radius}
        options={withPreset(RADII.map((id) => ({ value: id, label: id })))}
        onChange={set('radius')}
      />
    </section>
  );
}

/**
 * Temporary landing page for Step 1: proves the settings → tokens pipeline end to end.
 * It is replaced by the real Home page in Step 2.
 */
export default function FoundationPage() {
  const { settings, look } = useSettings();
  const money = useMoney();
  const [override, setOverride] = useState({});

  useEffect(() => {
    if (!DEV) return undefined;
    applyLook(resolveLook(settings.appearance, override));
    return () => applyLook(look);
  }, [override, settings.appearance, look]);

  const { name, slogan, logo } = settings.store;
  const logoUrl = assetUrl(logo, 'md');
  const active = DEV ? resolveLook(settings.appearance, override) : look;

  return (
    <main className="sf-container space-y-8 py-10 sm:py-14">
      <header className="flex flex-wrap items-center gap-4">
        {logoUrl ? (
          <img src={logoUrl} alt={name} className="h-10 w-auto" />
        ) : (
          <span className="flex size-10 items-center justify-center rounded-control bg-accent text-on-accent">
            <ShoppingBag className="size-5" aria-hidden="true" />
          </span>
        )}
        <div>
          <p className="sf-eyebrow">Storefront foundation</p>
          <h1 className="text-2xl sm:text-3xl">{name}</h1>
          {slogan && <p className="text-ink-soft">{slogan}</p>}
        </div>
      </header>

      <section className="sf-panel p-5 sm:p-6">
        <h2 className="mb-4 text-lg">Active look</h2>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          <Chip label="Theme" value={THEME_PRESETS[active.theme]?.label ?? active.theme} />
          <Chip label="Skin" value={active.skin} />
          <Chip label="Mode" value={active.mode} />
          <Chip label="Accent" value={active.accentColor ?? active.accent} />
          <Chip label="Font" value={FONTS[active.font]?.label ?? active.font} />
          <Chip label="Corners" value={active.radius} />
        </div>
      </section>

      <section className="sf-panel space-y-5 p-5 sm:p-6">
        <h2 className="text-lg">Colour tokens</h2>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {SHADES.map((shade) => (
            <div key={shade} className="space-y-1.5 text-center">
              <div className="h-12 rounded-control border border-line" style={{ background: `var(--sf-accent-${shade})` }} />
              <p className="text-[11px] font-semibold text-ink-faint">{shade}</p>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {[
            ['bg', 'bg-bg'],
            ['surface', 'bg-surface'],
            ['sunken', 'bg-sunken'],
            ['accent 2', 'bg-accent-2'],
            ['success', 'bg-success'],
            ['danger', 'bg-danger'],
          ].map(([label, cls]) => (
            <div key={label} className="space-y-1.5 text-center">
              <div className={cn('h-12 rounded-control border border-line', cls)} />
              <p className="text-[11px] font-semibold text-ink-faint">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="sf-panel space-y-5 p-5 sm:p-6">
          <h2 className="text-lg">Controls</h2>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="inline-flex h-11 items-center gap-2 rounded-control bg-accent px-6 text-sm font-semibold text-on-accent shadow-card transition hover:bg-accent-700"
            >
              <ShoppingBag className="size-4" aria-hidden="true" />
              Add to cart
            </button>
            <button
              type="button"
              className="inline-flex h-11 items-center rounded-control border border-line-strong bg-surface px-6 text-sm font-semibold text-ink transition hover:border-accent hover:text-accent-ink"
            >
              Buy now
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-pill bg-accent-100 px-3 py-1 text-xs font-semibold text-accent-ink">
              <Truck className="size-3.5" aria-hidden="true" />
              Free delivery
            </span>
          </div>
          <input
            type="text"
            placeholder="Search products, brands…"
            className="h-11 w-full rounded-control border border-line-strong bg-surface px-4 text-ink placeholder:text-ink-faint focus:border-accent focus:outline-none"
          />
          <p className="text-ink-soft">
            Body text at the standard reading size. বাংলা লেখা এখানে পড়তে সুন্দর দেখাবে এবং ফন্ট ঠিকমতো লোড হবে।
          </p>
        </div>

        <div className="sf-panel overflow-hidden">
          <div className="flex aspect-[16/9] items-end bg-gradient-to-br from-accent-200 via-accent-100 to-sunken p-4">
            <span className="rounded-pill bg-accent px-3 py-1 text-xs font-semibold text-on-accent">-25%</span>
          </div>
          <div className="space-y-2 p-5">
            <p className="sf-eyebrow">Sample product</p>
            <h3 className="text-lg">Premium sample product</h3>
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl font-bold text-accent-ink">{money(1450)}</span>
              <span className="text-sm text-ink-faint line-through">{money(1950)}</span>
            </div>
            {settings.shipping.freeAbove > 0 && (
              <p className="text-sm text-ink-soft">Free delivery over {money(settings.shipping.freeAbove)}</p>
            )}
          </div>
        </div>
      </section>

      {DEV && <Playground override={override} onChange={setOverride} onReset={() => setOverride({})} />}
    </main>
  );
}