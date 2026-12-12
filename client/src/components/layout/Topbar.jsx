import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Menu, WifiOff } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import GlobalSearch from '@/components/layout/GlobalSearch';
import NotificationBell from '@/components/layout/NotificationBell';
import UserMenu from '@/components/layout/UserMenu';
import { STOREFRONT_URL } from '@/config/app';
import { getPageTitle } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-1';

// Re-renders once a minute so the greeting and the date stay correct without a reload.
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
}

function useOnlineStatus() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);

    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return online;
}

function greetingFor(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Topbar({ onMenuClick }) {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const now = useNow();
  const online = useOnlineStatus();

  const title = getPageTitle(pathname);
  const firstName = user?.name?.trim()?.split(/\s+/)[0];

  const subtitle = useMemo(() => {
    const date = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
    const greeting = firstName ? `${greetingFor(now)}, ${firstName}` : greetingFor(now);
    return `${greeting} · ${date}`;
  }, [now, firstName]);

  return (
    <header className="relative z-20 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-white/70 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open menu"
        className={cn(
          '-ml-1 rounded-xl p-2 text-slate-500 transition-all duration-200 hover:scale-105 hover:bg-primary-50 hover:text-primary-700 active:scale-95 motion-reduce:transition-none motion-reduce:hover:scale-100 lg:hidden',
          focusRing
        )}
      >
        <Menu className="size-5" />
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className="hidden h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-primary-400 to-primary-700 sm:block"
          aria-hidden="true"
        />
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold leading-tight text-slate-900 sm:text-base">{title}</h1>
          <p className="hidden truncate text-xs leading-tight text-slate-500 sm:block">{subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {!online && (
          <span
            role="status"
            className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 ring-1 ring-amber-200"
          >
            <WifiOff className="size-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Offline</span>
          </span>
        )}

        <GlobalSearch />

        <a
          href={STOREFRONT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            'group inline-flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-600 ring-1 ring-slate-200/70 transition-all duration-200',
            'hover:bg-gradient-to-r hover:from-primary-600 hover:to-primary-500 hover:text-white hover:shadow-md hover:shadow-primary-600/25 hover:ring-transparent',
            'motion-reduce:transition-none',
            focusRing
          )}
        >
          <ExternalLink
            className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-x-0 motion-reduce:group-hover:translate-y-0"
            aria-hidden="true"
          />
          <span className="hidden sm:inline">View store</span>
        </a>

        <NotificationBell />
        <UserMenu />
      </div>

      {/* Thin brand gradient along the bottom edge. */}
      <div
        className="pointer-events-none absolute inset-x-0 -bottom-px h-px bg-gradient-to-r from-transparent via-primary-400/60 to-transparent"
        aria-hidden="true"
      />
    </header>
  );
}