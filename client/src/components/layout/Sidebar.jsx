import { useEffect, useMemo, useState } from 'react';
import { NavLink, matchPath, useLocation } from 'react-router-dom';
import { ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react';
import BrandMark from '@/components/BrandMark';
import ChatUnreadBadge from '@/components/chat/ChatUnreadBadge';
import PendingReviewsBadge from '@/components/reviews/PendingReviewsBadge';
import { getVisibleNav } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { initialsOf, roleLabel } from '@/lib/user';
import { cn } from '@/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1';

function topLevelClass(isActive, collapsed) {
  return cn(
    'group relative flex items-center rounded-md text-sm font-medium transition-all duration-200 ease-out motion-reduce:transition-none',
    focusRing,
    collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5',
    isActive
      ? 'bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 font-semibold text-white shadow-md shadow-primary-600/30'
      : cn(
          'text-slate-600 hover:bg-primary-50 hover:text-primary-700',
          !collapsed && 'hover:translate-x-0.5 motion-reduce:hover:translate-x-0'
        )
  );
}

function iconClass(isActive) {
  return cn(
    'size-5 shrink-0 transition-all duration-200 motion-reduce:transition-none',
    isActive ? 'text-white' : 'text-slate-400 group-hover:scale-110 group-hover:text-primary-600'
  );
}

function NavItem({ item, collapsed }) {
  const Icon = item.icon;
  const showChatBadge = item.to === '/chat';

  return (
    <NavLink
      to={item.to}
      end={item.end}
      title={collapsed ? item.label : undefined}
      className={({ isActive }) => topLevelClass(isActive, collapsed)}
    >
      {({ isActive }) => (
        <>
          {Icon && <Icon className={iconClass(isActive)} aria-hidden="true" />}
          {!collapsed && <span className="truncate">{item.label}</span>}
          {showChatBadge &&
            (collapsed ? (
              <span className="absolute right-1 top-0.5 origin-top-right scale-75">
                <ChatUnreadBadge />
              </span>
            ) : (
              <span className="ml-auto">
                <ChatUnreadBadge />
              </span>
            ))}
        </>
      )}
    </NavLink>
  );
}

function NavGroup({ group, pathname, collapsed, onExpand }) {
  const Icon = group.icon;
  const active = group.items.some((item) => matchPath({ path: item.to, end: item.end ?? false }, pathname));
  const [open, setOpen] = useState(active);

  // Navigating into a group (dashboard shortcut, deep link) opens it.
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  const handleToggle = () => {
    if (collapsed) {
      // In the icon rail there is no room for children: expand the sidebar and open this group.
      setOpen(true);
      onExpand?.();
      return;
    }
    setOpen((value) => !value);
  };

  const expanded = open && !collapsed;

  return (
    <div>
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={expanded}
        title={collapsed ? group.label : undefined}
        className={cn(
          'group flex w-full items-center rounded-md text-left text-sm font-medium transition-all duration-200 ease-out motion-reduce:transition-none',
          focusRing,
          collapsed ? 'justify-center px-0 py-2.5' : 'justify-between px-3 py-2.5',
          active
            ? 'bg-primary-50 font-semibold text-primary-700'
            : cn(
                'text-slate-600 hover:bg-primary-50 hover:text-primary-700',
                !collapsed && 'hover:translate-x-0.5 motion-reduce:hover:translate-x-0'
              )
        )}
      >
        <span className={cn('flex min-w-0 items-center', !collapsed && 'gap-3')}>
          <Icon
            className={cn(
              'size-5 shrink-0 transition-all duration-200 motion-reduce:transition-none',
              active ? 'text-primary-600' : 'text-slate-400 group-hover:scale-110 group-hover:text-primary-600'
            )}
            aria-hidden="true"
          />
          {!collapsed && <span className="truncate">{group.label}</span>}
        </span>
        {!collapsed && (
          <ChevronRight
            className={cn(
              'size-4 shrink-0 text-slate-400 transition-transform duration-300 motion-reduce:transition-none',
              open && 'rotate-90 text-primary-600'
            )}
            aria-hidden="true"
          />
        )}
      </button>

      {!collapsed && (
        <div
          className={cn(
            'grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none',
            open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          )}
          aria-hidden={!open}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="ml-[1.4rem] mt-1 space-y-0.5 border-l border-slate-200 pb-1 pl-3">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  tabIndex={open ? 0 : -1}
                  className={({ isActive }) =>
                    cn(
                      'group/child flex items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] font-medium transition-all duration-200 ease-out motion-reduce:transition-none',
                      focusRing,
                      isActive
                        ? 'bg-gradient-to-r from-primary-700 via-primary-600 to-primary-500 font-semibold text-white shadow-sm shadow-primary-600/25'
                        : 'text-slate-500 hover:translate-x-0.5 hover:bg-primary-50 hover:text-primary-700 motion-reduce:hover:translate-x-0'
                    )
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-current opacity-40 transition-all duration-200 group-hover/child:scale-125 group-hover/child:opacity-100"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.to === '/reviews' && <PendingReviewsBadge />}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Sidebar({ onClose, collapsed = false, onToggleCollapse, onExpand }) {
  const { user, can } = useAuth();
  const { pathname } = useLocation();
  const nav = useMemo(() => getVisibleNav(can), [can]);

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-white">
      {/* Soft brand glow behind the header. */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-primary-50/80 via-primary-50/20 to-transparent"
        aria-hidden="true"
      />

      <div
        className={cn(
          'relative z-10 flex h-16 shrink-0 items-center border-b border-slate-200/80',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        {!collapsed && (
          <div className="min-w-0">
            <BrandMark />
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className={cn(
            'rounded-md p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 lg:hidden',
            focusRing
          )}
        >
          <X className="size-5" />
        </button>

        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden rounded-md p-2 text-slate-400 transition-all duration-200 hover:bg-primary-50 hover:text-primary-700 lg:inline-flex',
              focusRing
            )}
          >
            {collapsed ? <ChevronsRight className="size-5" /> : <ChevronsLeft className="size-5" />}
          </button>
        )}
      </div>

      <nav
        className={cn(
          'relative z-10 flex-1 space-y-1 overflow-y-auto py-4 [scrollbar-width:thin]',
          collapsed ? 'px-2' : 'px-3'
        )}
        aria-label="Main navigation"
      >
        {nav.map((entry) => {
          if (entry.type === 'heading') {
            if (collapsed) {
              return <hr key={`heading-${entry.label}`} className="mx-2 my-3 border-slate-200 first:hidden" />;
            }

            return (
              <p
                key={`heading-${entry.label}`}
                className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 first:pt-0"
              >
                {entry.label}
              </p>
            );
          }

          if (entry.type === 'link') return <NavItem key={entry.to} item={entry} collapsed={collapsed} />;

          return (
            <NavGroup key={entry.label} group={entry} pathname={pathname} collapsed={collapsed} onExpand={onExpand} />
          );
        })}
      </nav>

      <div className={cn('relative z-10 shrink-0 border-t border-slate-200/80', collapsed ? 'p-2' : 'p-3')}>
        <div
          className={cn(
            'flex items-center rounded-md bg-slate-50 ring-1 ring-slate-200/70 transition-colors duration-200 hover:bg-primary-50/60',
            collapsed ? 'justify-center p-1.5' : 'gap-3 p-2'
          )}
          title={collapsed ? user?.name : undefined}
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-xs font-bold text-white shadow-sm">
            {initialsOf(user?.name)}
            <span
              className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-emerald-500"
              aria-hidden="true"
            />
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
              <p className="truncate text-xs text-slate-500">{roleLabel(user)}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}