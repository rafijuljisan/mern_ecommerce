import { useCallback, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { ToastContext } from './toast-context';
import { cn } from '@/lib/utils';

const STYLES = {
  success: { box: 'border-emerald-200', icon: CheckCircle2, iconColor: 'text-emerald-500' },
  error: { box: 'border-red-200', icon: AlertCircle, iconColor: 'text-red-500' },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id));
    timers.current.delete(id);
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (variant, message) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-3), { id, variant, message }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), variant === 'error' ? 6000 : 3500)
      );
      return id;
    },
    [dismiss]
  );

  const value = useMemo(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      dismiss,
    }),
    [push, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2"
      >
        {toasts.map(({ id, variant, message }) => {
          const { box, icon: Icon, iconColor } = STYLES[variant];

          return (
            <div
              key={id}
              role={variant === 'error' ? 'alert' : 'status'}
              className={cn(
                'pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 shadow-lg',
                box
              )}
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', iconColor)} aria-hidden="true" />
              <p className="min-w-0 flex-1 text-sm font-medium text-slate-800">{message}</p>
              <button
                type="button"
                onClick={() => dismiss(id)}
                aria-label="Dismiss"
                className="rounded p-0.5 text-slate-400 transition hover:text-slate-700"
              >
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}