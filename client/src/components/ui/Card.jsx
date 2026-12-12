import { cn } from '@/lib/utils';

export function Card({ className, children, interactive = false, ...props }) {
  return (
    <div
      className={cn(
        'rounded-lg border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.05)]',
        interactive &&
          'transition-[box-shadow,border-color,transform] duration-200 ease-out hover:-translate-y-px hover:border-primary-200 hover:shadow-md hover:shadow-slate-900/5 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, accent = true, className }) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-5 pt-5', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {accent && (
          <span
            className="h-7 w-0.5 shrink-0 rounded-full bg-gradient-to-b from-primary-400 to-primary-700"
            aria-hidden="true"
          />
        )}
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold leading-tight tracking-tight text-slate-900">{title}</h2>
          {subtitle && <p className="mt-0.5 truncate text-xs leading-tight text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Optional: standard padding for content under a CardHeader. */
export function CardBody({ className, children }) {
  return <div className={cn('px-5 pb-5 pt-4', className)}>{children}</div>;
}

/** Optional: a quiet strip for actions or totals at the bottom of a card. */
export function CardFooter({ className, children }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 rounded-b-lg border-t border-slate-100 bg-slate-50/70 px-5 py-3',
        className
      )}
    >
      {children}
    </div>
  );
}