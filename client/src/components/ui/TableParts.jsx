import { Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const ALIGN = { right: 'text-right', center: 'text-center' };

/** Table header cell. Leave the children empty for the actions column (adds a screen-reader label). */
export function Th({ align, className, children }) {
  return (
    <th
      scope="col"
      className={cn('whitespace-nowrap px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500', ALIGN[align], className)}
    >
      {children ?? <span className="sr-only">Actions</span>}
    </th>
  );
}

export function SkeletonRows({ rows = 6, columns }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: columns }, (_, cell) => (
        <td key={cell} className="px-3 py-2.5">
          <div className="h-4 w-full max-w-[7rem] animate-pulse rounded bg-slate-200/70" />
        </td>
      ))}
    </tr>
  ));
}

/** Edit and delete icon buttons for the last column of a row. `name` is used in the aria-labels. */
export function RowActions({ name, canEdit, canDelete, onEdit, onDelete }) {
  return (
    <div className="flex items-center justify-end gap-0.5">
      {canEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${name}`}
          className="rounded p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-primary-600"
        >
          <Pencil className="size-4" aria-hidden="true" />
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${name}`}
          className="rounded p-1.5 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/** Centered "nothing here" block. `children` is the optional call-to-action. */
export function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <Icon className="size-9 text-slate-300" aria-hidden="true" />
      <p className="mt-3 text-sm font-semibold text-slate-700">{title}</p>
      {text && <p className="mt-1 text-xs text-slate-500">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}