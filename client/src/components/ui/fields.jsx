import { forwardRef, useEffect, useRef } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Compact form controls (flat, 6px corners) used by the product pages. */

export const controlClass = (error) =>
  cn(
    'block w-full rounded-md border bg-white text-sm text-slate-900 transition placeholder:text-slate-400',
    'focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400',
    error ? 'border-red-400 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/20'
  );

/** Label + control + message. `name` lets the form scroll to this field when it has an error. */
export function Field({ label, hint, error, required, htmlFor, name, action, className, children }) {
  return (
    <div className={className} data-field={name}>
      {(label || action) && (
        <div className="mb-1 flex items-center justify-between gap-2">
          {label ? (
            <label htmlFor={htmlFor} className="text-xs font-semibold text-slate-700">
              {label}
              {required && <span className="ml-0.5 text-red-500">*</span>}
            </label>
          ) : (
            <span />
          )}
          {action}
        </div>
      )}

      {children}

      {error ? (
        <p role="alert" className="mt-1 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef(function TextInput(
  { error, prefix, suffix, size = 'md', className, inputClassName, ...props },
  ref
) {
  const height = size === 'sm' ? 'h-8' : 'h-9';
  const addon = 'inline-flex shrink-0 items-center border border-slate-300 bg-slate-50 px-2.5 text-xs font-medium text-slate-500';

  return (
    <div className={cn((prefix || suffix) && 'flex', className)}>
      {prefix && <span className={cn(addon, height, 'rounded-l-md border-r-0')}>{prefix}</span>}

      <input
        ref={ref}
        aria-invalid={Boolean(error)}
        className={cn(
          controlClass(error),
          height,
          'px-2.5',
          (prefix || suffix) && 'min-w-0 flex-1',
          prefix && 'rounded-l-none',
          suffix && 'rounded-r-none',
          inputClassName
        )}
        {...props}
      />

      {suffix && <span className={cn(addon, height, 'rounded-r-md border-l-0')}>{suffix}</span>}
    </div>
  );
});

export function TextArea({ error, maxLength, showCount = false, value, rows = 3, className, ...props }) {
  const length = String(value ?? '').length;

  return (
    <div className={className}>
      <textarea
        rows={rows}
        value={value}
        aria-invalid={Boolean(error)}
        className={cn(controlClass(error), 'resize-y px-2.5 py-2 leading-relaxed')}
        {...props}
      />
      {showCount && maxLength && (
        <p className={cn('mt-1 text-right text-[11px]', length > maxLength ? 'font-semibold text-red-600' : 'text-slate-400')}>
          {length}/{maxLength}
        </p>
      )}
    </div>
  );
}

export function SelectInput({ error, options, size = 'md', className, children, ...props }) {
  return (
    <div className={cn('relative', className)}>
      <select
        aria-invalid={Boolean(error)}
        className={cn(controlClass(error), size === 'sm' ? 'h-8' : 'h-9', 'appearance-none pl-2.5 pr-8')}
        {...props}
      >
        {options
          ? options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          : children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
    </div>
  );
}

export function Checkbox({ indeterminate = false, className, ...props }) {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);

  return <input ref={ref} type="checkbox" className={cn('size-4 cursor-pointer rounded border-slate-300 accent-primary-600', className)} {...props} />;
}

export function Toggle({ checked, onChange, disabled, label, size = 'md', id }) {
  const small = size === 'sm';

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
        'relative inline-flex shrink-0 items-center rounded-full transition-colors',
        'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1',
        'disabled:cursor-not-allowed disabled:opacity-50',
        small ? 'h-5 w-9' : 'h-6 w-11',
        checked ? 'bg-primary-600' : 'bg-slate-300'
      )}
    >
      <span
        className={cn(
          'inline-block rounded-full bg-white shadow transition-transform',
          small ? 'size-4' : 'size-5',
          checked ? (small ? 'translate-x-[18px]' : 'translate-x-[22px]') : 'translate-x-0.5'
        )}
      />
    </button>
  );
}

export function ToggleRow({ label, description, ...toggle }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-800">{label}</p>
        {description && <p className="mt-0.5 text-xs leading-snug text-slate-500">{description}</p>}
      </div>
      <Toggle label={label} {...toggle} />
    </div>
  );
}