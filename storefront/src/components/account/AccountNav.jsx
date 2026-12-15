import { NavLink } from 'react-router-dom';
import { cn } from '@/lib/utils';

/**
 * Dashboard sections: a column beside the page on large screens, a scrollable row of pills on small ones.
 * items: [{ to, label, icon, count? }]
 */
export default function AccountNav({ items }) {
  return (
    <nav aria-label="My account" className="sf-noscrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 lg:overflow-visible">
      <ul className="flex gap-2 lg:flex-col lg:gap-1">
        {items.map(({ to, label, icon: Icon, count }) => (
          <li key={to} className="shrink-0">
            <NavLink
              to={to}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-2.5 rounded-control border px-3.5 py-2.5 text-sm font-semibold transition-colors lg:border-transparent',
                  isActive
                    ? 'border-accent-300 bg-accent-50 text-accent-ink'
                    : 'border-line text-ink-soft hover:bg-sunken hover:text-ink lg:hover:border-transparent'
                )
              }
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1 whitespace-nowrap">{label}</span>
              {count > 0 && <span className="rounded-pill bg-sunken px-2 py-0.5 text-[11px] font-bold text-ink-faint">{count}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
