import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, Loader2, LogOut, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '@/components/ui/Avatar';
import { useAuth } from '@/hooks/useAuth';
import { roleLabel } from '@/lib/user';
import { cn } from '@/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1';

const itemBase =
  'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium transition-colors duration-150 focus-visible:outline-none';

export default function UserMenu() {
  const { user, logout } = useAuth();
  const menuId = useId();

  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);

  const firstName = user?.name?.trim()?.split(/\s+/)[0] ?? '';
  const role = roleLabel(user);

  const closeAndReturnFocus = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  /* outside click + Escape */
  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAndReturnFocus();
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, closeAndReturnFocus]);

  /* move focus into the menu once it is open */
  useEffect(() => {
    if (!open) return undefined;

    const frame = window.requestAnimationFrame(() => {
      menuRef.current?.querySelector('[role="menuitem"]:not([disabled])')?.focus();
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  const onMenuKeyDown = (event) => {
    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not([disabled])') ?? [])];
    if (items.length === 0) return;

    const current = items.indexOf(document.activeElement);
    let next = null;

    if (event.key === 'ArrowDown') next = items[(current + 1) % items.length];
    else if (event.key === 'ArrowUp') next = items[(current - 1 + items.length) % items.length];
    else if (event.key === 'Home') next = items[0];
    else if (event.key === 'End') next = items[items.length - 1];
    else if (event.key === 'Tab') setOpen(false);

    if (next) {
      event.preventDefault();
      next.focus();
    }
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Account menu"
        className={cn(
          'group flex items-center gap-2 rounded-lg py-1 pl-1 pr-1.5 transition-colors duration-150 hover:bg-slate-100 md:pr-2',
          open && 'bg-slate-100',
          focusRing
        )}
      >
        <Avatar
          name={user?.name}
          src={user?.avatar}
          size="sm"
          className="ring-2 ring-white transition-shadow duration-150 group-hover:ring-primary-100"
        />

        <span className="hidden min-w-0 text-left leading-tight md:block">
          <span className="block max-w-[8rem] truncate text-sm font-semibold text-slate-800">{firstName}</span>
          <span className="block max-w-[8rem] truncate text-[11px] font-medium text-slate-500">{role}</span>
        </span>

        <ChevronDown
          className={cn(
            'size-3.5 text-slate-400 transition-transform duration-200 motion-reduce:transition-none',
            open && 'rotate-180 text-slate-600'
          )}
          aria-hidden="true"
        />
      </button>

      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label="Account"
        onKeyDown={onMenuKeyDown}
        className={cn(
          'absolute right-0 z-50 mt-2 w-60 origin-top-right overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg shadow-slate-900/10',
          'transition duration-150 ease-out motion-reduce:transition-none',
          open
            ? 'visible translate-y-0 scale-100 opacity-100'
            : 'pointer-events-none invisible -translate-y-1 scale-95 opacity-0'
        )}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-3 py-3">
          <Avatar name={user?.name} src={user?.avatar} size="md" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight text-slate-900">{user?.name}</p>
            <p className="truncate text-xs leading-tight text-slate-500">{user?.email}</p>
            <span className="mt-1.5 inline-flex items-center rounded-md bg-primary-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary-700 ring-1 ring-inset ring-primary-600/15">
              {role}
            </span>
          </div>
        </div>

        <div className="p-1">
          <Link
            to="/profile"
            role="menuitem"
            tabIndex={open ? 0 : -1}
            onClick={() => setOpen(false)}
            className={cn(itemBase, 'text-slate-700 hover:bg-slate-100 focus-visible:bg-slate-100')}
          >
            <UserRound className="size-4 text-slate-400" aria-hidden="true" />
            My profile
          </Link>
        </div>

        <div className="border-t border-slate-100 p-1">
          <button
            type="button"
            role="menuitem"
            tabIndex={open ? 0 : -1}
            onClick={handleLogout}
            disabled={signingOut}
            className={cn(
              itemBase,
              'text-red-600 hover:bg-red-50 focus-visible:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60'
            )}
          >
            {signingOut ? (
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <LogOut className="size-4" aria-hidden="true" />
            )}
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </div>
    </div>
  );
}