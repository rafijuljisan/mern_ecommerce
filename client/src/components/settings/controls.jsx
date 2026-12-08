import { forwardRef, useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';

const BASE =
  'block w-full rounded-lg border bg-white text-sm text-slate-900 transition placeholder:text-slate-400 focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

const tone = (error) =>
  error
    ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
    : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/15';

export const Input = forwardRef(function Input({ error, prefix, icon: Icon, right, className, ...props }, ref) {
  return (
    <div className="relative">
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
      )}
      {!Icon && prefix && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-slate-400">
          {prefix}
        </span>
      )}

      <input
        ref={ref}
        aria-invalid={Boolean(error)}
        className={cn(
          BASE,
          'h-10',
          Icon ? 'pl-9' : prefix ? 'pl-8' : 'pl-3',
          right ? 'pr-11' : 'pr-3',
          tone(error),
          className
        )}
        {...props}
      />

      {right && <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{right}</div>}
    </div>
  );
});

export function Textarea({ error, maxLength, value, rows = 3, className, ...props }) {
  const length = String(value ?? '').length;

  return (
    <div>
      <textarea
        rows={rows}
        value={value}
        aria-invalid={Boolean(error)}
        className={cn(BASE, 'resize-y px-3 py-2.5 leading-relaxed', tone(error), className)}
        {...props}
      />
      {maxLength && (
        <p className={cn('mt-1 text-right text-[11px]', length > maxLength ? 'font-semibold text-red-600' : 'text-slate-400')}>
          {length}/{maxLength}
        </p>
      )}
    </div>
  );
}

export function Select({ error, options, className, ...props }) {
  return (
    <div className="relative">
      <select
        aria-invalid={Boolean(error)}
        className={cn(BASE, 'h-10 appearance-none pl-3 pr-9', tone(error), className)}
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  );
}

export function SecretInput({ error, ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      {...props}
      error={error}
      type={visible ? 'text' : 'password'}
      autoComplete="new-password"
      spellCheck={false}
      className={cn('font-mono', props.className)}
      right={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? 'Hide value' : 'Show value'}
          className="rounded-md p-2 text-slate-400 transition hover:text-slate-600"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}

export function Switch({ checked, onChange, disabled, id, label }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50',
        checked ? 'bg-primary-600' : 'bg-slate-300'
      )}
    >
      <span
        className={cn(
          'inline-block size-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

export function RangeInput({ value, onChange, min, max, unit, disabled, id }) {
  return (
    <div className="flex items-center gap-3">
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        disabled={disabled}
        onChange={onChange}
        className="h-2 w-full cursor-pointer accent-primary-600 disabled:cursor-not-allowed"
      />
      <span className="w-14 shrink-0 rounded-md bg-slate-100 px-2 py-1 text-center text-xs font-semibold text-slate-700">
        {value}
        {unit}
      </span>
    </div>
  );
}