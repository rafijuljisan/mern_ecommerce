import { useEffect, useMemo, useState } from 'react';
import { NavLink, matchPath, useLocation } from 'react-router-dom';
import { ChevronRight, X } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import ChatUnreadBadge from '@/components/chat/ChatUnreadBadge';
import PendingReviewsBadge from '@/components/reviews/PendingReviewsBadge';
import { getVisibleNav } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { initialsOf, roleLabel } from '@/lib/user';
import { cn } from '@/lib/utils';

const linkClass = ({ isActive }) =>
  cn(
    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-primary-50 font-semibold text-primary-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  );

function NavItem({ item }) {
  const Icon = item.icon;

  return (
    <NavLink to={item.to} end={item.end} className={linkClass}>
      {({ isActive }) => (
        <>
          {Icon && <Icon className={cn('size-[18px] shrink-0', isActive ? 'text-primary-600' : 'text-slate-400')} aria-hidden="true" />}
          <span className="truncate">{item.label}</span>
          {item.to === '/chat' && <ChatUnreadBadge />}
        </>
      )}
    </NavLink>
  );
}

function NavGroup({ group, pathname }) {
  const Icon = group.icon;
  const active = group.items.some((item) => matchPath({ path: item.to, end: item.end ?? false }, pathname));
  const [open, setOpen] = useState(active);

  // Navigating into a group (dashboard shortcut, deep link) opens it.
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={cn(
          'flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm font-medium transition-colors',
          active ? 'bg-slate-50 font-semibold text-primary-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary-600' : 'text-slate-400')} aria-hidden="true" />
          <span className="truncate">{group.label}</span>
        </span>
        <ChevronRight className={cn('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-90')} aria-hidden="true" />
      </button>

      {open && (
        <div className="ml-[1.35rem] mt-0.5 space-y-0.5 border-l border-slate-200 pl-2.5">
          {group.items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium transition-colors',
                  isActive ? 'bg-primary-50 font-semibold text-primary-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                )
              }
            >
              <span className="truncate">{item.label}</span>
              {item.to === '/reviews' && <PendingReviewsBadge />}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ onClose }) {
  const { user, can } = useAuth();
  const { pathname } = useLocation();
  const nav = useMemo(() => getVisibleNav(can), [can]);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
        <BrandMark />
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden"
        >
          <X className="size-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3" aria-label="Main navigation">
        {nav.map((entry) => {
          if (entry.type === 'heading') {
            return (
              <p
                key={`heading-${entry.label}`}
                className="px-2.5 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-slate-400 first:pt-0"
              >
                {entry.label}
              </p>
            );
          }

          if (entry.type === 'link') return <NavItem key={entry.to} item={entry} />;

          return <NavGroup key={entry.label} group={entry} pathname={pathname} />;
        })}
      </nav>

      <div className="shrink-0 border-t border-slate-200 p-3">
        <div className="flex items-center gap-3 rounded-lg px-1.5 py-1">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-700">
            {initialsOf(user?.name)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
            <p className="truncate text-xs text-slate-500">{roleLabel(user)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}