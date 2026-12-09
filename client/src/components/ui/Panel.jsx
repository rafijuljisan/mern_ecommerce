import { cn } from '@/lib/utils';

/** Flat content block: thin border, small corners, compact header. */
export default function Panel({ title, description, action, name, flush = false, className, children }) {
  return (
    <section data-field={name} className={cn('rounded-md border border-slate-200 bg-white', className)}>
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-2.5">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        {action}
      </header>

      <div className={flush ? '' : 'p-4'}>{children}</div>
    </section>
  );
}