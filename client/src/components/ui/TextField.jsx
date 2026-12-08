import { forwardRef, useId } from 'react';
import { cn } from '@/lib/utils';

const TextField = forwardRef(function TextField(
  { label, error, hint, icon: Icon, rightElement, className, inputClassName, id, ...props },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={className}>
      {label && (
        <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-slate-700">
          {label}
        </label>
      )}

      <div className="relative">
        {Icon && (
          <Icon
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        )}

        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          aria-describedby={messageId}
          className={cn(
            'block h-11 w-full rounded-lg border bg-white text-sm text-slate-900 transition',
            'placeholder:text-slate-400 focus:outline-none focus:ring-4',
            'disabled:bg-slate-50 disabled:text-slate-500',
            Icon ? 'pl-10' : 'pl-3.5',
            rightElement ? 'pr-11' : 'pr-3.5',
            error
              ? 'border-red-400 focus:border-red-500 focus:ring-red-500/15'
              : 'border-slate-300 focus:border-primary-500 focus:ring-primary-500/15',
            inputClassName
          )}
          {...props}
        />

        {rightElement && <div className="absolute inset-y-0 right-0 flex items-center pr-1.5">{rightElement}</div>}
      </div>

      {error ? (
        <p id={messageId} className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-1.5 text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

export default TextField;