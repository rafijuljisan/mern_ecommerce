import { ExternalLink, Menu } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import NotificationBell from '@/components/layout/NotificationBell';
import UserMenu from '@/components/layout/UserMenu';
import { STOREFRONT_URL } from '@/config/app';
import { getPageTitle } from '@/config/navigation';

export default function Topbar({ onMenuClick }) {
  const { pathname } = useLocation();

  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:px-6">
      <button
        type="button"
        onClick={onMenuClick}
        aria-label="Open menu"
        className="-ml-1 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{getPageTitle(pathname)}</p>

      <div className="flex shrink-0 items-center gap-2">
        <a
          href={STOREFRONT_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-600 transition hover:bg-primary-50 hover:text-primary-700"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          <span className="hidden sm:inline">View store</span>
        </a>

        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  );
}