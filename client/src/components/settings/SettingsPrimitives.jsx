import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A card that groups related settings. */
export function SettingsGroup({ title, description, children }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-100 px-5 py-4">
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
        {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}

/** One setting: label and help on the left, the control on the right. */
export function SettingRow({ label, description, htmlFor, error, warning, align = 'start', disabled, children }) {
  return (
    <div
      className={cn(
        'grid gap-x-10 gap-y-3 px-5 py-4 transition-opacity md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
        disabled && 'opacity-60'
      )}
    >
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium text-slate-900">
          {label}
        </label>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-slate-500">{description}</p>}
      </div>

      <div className={cn('min-w-0', align === 'end' && 'md:flex md:justify-end')}>
        <div className={cn(align === 'end' && 'md:flex-none', align !== 'end' && 'w-full')}>{children}</div>

        {warning && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 md:basis-full">
            <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{warning}</span>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}