import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

/** Quick links to sibling / child categories under the page title. items: [{ label, to, active }] */
export default function CategoryChips({ items }) {
  if (items.length < 2) return null;

  return (
    <nav aria-label="Categories" className="sf-noscrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          aria-current={item.active ? 'page' : undefined}
          className={cn(
            'inline-flex h-10 shrink-0 items-center rounded-pill border px-4 text-sm font-semibold transition-colors',
            item.active
              ? 'border-accent bg-accent text-on-accent shadow-card'
              : 'border-line-strong bg-surface text-ink-soft hover:border-accent hover:text-accent-ink'
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}