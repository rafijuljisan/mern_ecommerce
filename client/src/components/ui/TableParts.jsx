import { ChevronDown, ChevronUp, ChevronsUpDown, Pencil, Trash2 } from 'lucide-react';
import Skeleton from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';

const ALIGN = { right: 'text-right', center: 'text-center' };

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1';

/* ------------------------------------------------------------------ frame ------------------------------------------------------------------ */

/**
 * Spreadsheet-style frame: solid outer border, scrolls on overflow, striped rows, row hover.
 * Wrap your <thead>/<tbody> in it. Pass `maxHeight` (e.g. "70vh") to scroll vertically with the header pinned.
 * Cell borders come from <Th> and <Td>; the last row and column drop theirs so the frame is never doubled.
 */
export function DataTable({ children, className, tableClassName, maxHeight, caption }) {
  return (
    <div
      className={cn(
        'overflow-auto rounded-lg border border-slate-300 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)]',
        className
      )}
      style={maxHeight ? { maxHeight } : undefined}
    >
      <table
        className={cn(
          'w-full border-separate border-spacing-0 text-left text-sm',
          '[&_tbody_tr]:transition-colors [&_tbody_tr]:duration-150',
          '[&_tbody_tr:nth-child(even)]:bg-slate-50/60',
          '[&_tbody_tr:hover]:!bg-primary-50/70',
          '[&_tbody_tr:last-child>td]:border-b-0',
          tableClassName
        )}
      >
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

/* ------------------------------------------------------------------ cells ------------------------------------------------------------------ */

/**
 * Header cell. Leave the children empty for the actions column (adds a screen-reader label).
 * Give it `onSort` to make it a sort button; `sorted` is 'asc', 'desc' or nothing.
 */
export function Th({ align, className, children, sorted, onSort, ...props }) {
  const content = children ?? <span className="sr-only">Actions</span>;
  const sortable = typeof onSort === 'function';
  const SortIcon = sorted === 'asc' ? ChevronUp : sorted === 'desc' ? ChevronDown : ChevronsUpDown;

  let ariaSort;
  if (sortable) {
    if (sorted === 'asc') ariaSort = 'ascending';
    else if (sorted === 'desc') ariaSort = 'descending';
    else ariaSort = 'none';
  }

  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cn(
        'sticky top-0 z-10 whitespace-nowrap border-b border-r border-slate-300 bg-slate-100 px-3 py-2.5',
        'text-[11px] font-semibold uppercase tracking-wider text-slate-600 last:border-r-0',
        sorted && 'text-primary-700 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-primary-500',
        ALIGN[align],
        className
      )}
      {...props}
    >
      {sortable ? (
        <button
          type="button"
          onClick={onSort}
          className={cn(
            '-mx-1.5 -my-1 inline-flex items-center gap-1 rounded px-1.5 py-1 uppercase tracking-wider transition-colors hover:bg-slate-200/70',
            align === 'right' && 'flex-row-reverse',
            focusRing
          )}
        >
          {content}
          <SortIcon className={cn('size-3.5 shrink-0', sorted ? 'text-primary-600' : 'text-slate-400')} aria-hidden="true" />
        </button>
      ) : (
        content
      )}
    </th>
  );
}

/** Body cell with a solid grid line on its right and bottom edge. `numeric` right-aligns with tabular figures. */
export function Td({ align, numeric = false, className, children, ...props }) {
  return (
    <td
      className={cn(
        'border-b border-r border-slate-200 px-3 py-2 text-sm text-slate-700 last:border-r-0',
        numeric && 'text-right tabular-nums',
        ALIGN[align],
        className
      )}
      {...props}
    >
      {children}
    </td>
  );
}

/* ------------------------------------------------------------------ loading ------------------------------------------------------------------ */

const CELL_WIDTHS = ['72%', '48%', '86%', '58%', '66%', '40%'];

export function SkeletonRows({ rows = 6, columns }) {
  return Array.from({ length: rows }, (_, row) => (
    <tr key={row}>
      {Array.from({ length: columns }, (_, cell) => (
        <Td key={cell}>
          <Skeleton
            delay={row * 60 + cell * 25}
            className="h-3.5"
            // Widths vary per cell so it reads as content, not a grid of identical bars.
            style={{ width: CELL_WIDTHS[(row + cell) % CELL_WIDTHS.length] }}
          />
        </Td>
      ))}
    </tr>
  ));
}

/* ------------------------------------------------------------------ actions ------------------------------------------------------------------ */

const actionBase =
  'inline-flex size-7 items-center justify-center rounded border border-slate-200 bg-white text-slate-500 transition-colors duration-150';

/** Edit and delete icon buttons for the last column of a row. `name` is used in the aria-labels. */
export function RowActions({ name, canEdit, canDelete, onEdit, onDelete }) {
  return (
    <div className="flex items-center justify-end gap-1">
      {canEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${name}`}
          title="Edit"
          className={cn(
            actionBase,
            'hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 active:bg-primary-100',
            focusRing
          )}
        >
          <Pencil className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Delete ${name}`}
          title="Delete"
          className={cn(
            actionBase,
            'hover:border-red-300 hover:bg-red-50 hover:text-red-600 active:bg-red-100 focus-visible:ring-red-500/50',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1'
          )}
        >
          <Trash2 className="size-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ empty ------------------------------------------------------------------ */

/** Centered "nothing here" block on a faint grid. `children` is the optional call-to-action. */
export function EmptyState({ icon: Icon, title, text, children }) {
  return (
    <div className="relative flex flex-col items-center overflow-hidden px-6 py-14 text-center">
      <div
        className={cn(
          'pointer-events-none absolute inset-0 opacity-60',
          'bg-[linear-gradient(to_right,#e2e8f0_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f0_1px,transparent_1px)] bg-[size:28px_28px]',
          '[mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]'
        )}
        aria-hidden="true"
      />

      <span className="relative flex size-12 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-400 shadow-sm">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <p className="relative mt-4 text-sm font-semibold text-slate-800">{title}</p>
      {text && <p className="relative mt-1 max-w-sm text-xs text-slate-500">{text}</p>}
      {children && <div className="relative mt-4">{children}</div>}
    </div>
  );
}