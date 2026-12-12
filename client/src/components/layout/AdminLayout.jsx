import { useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '@/components/layout/Sidebar';
import Topbar from '@/components/layout/Topbar';
import ThemeSync from '@/components/layout/ThemeSync';
import ChatRealtime from '@/components/chat/ChatRealtime';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'admin.sidebar.collapsed';
const DESKTOP_QUERY = '(min-width: 1024px)';

function readCollapsed() {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === '1';
  } catch {
    return false;
  }
}

function useIsDesktop() {
  const [matches, setMatches] = useState(() => window.matchMedia(DESKTOP_QUERY).matches);

  useEffect(() => {
    const query = window.matchMedia(DESKTOP_QUERY);
    const onChange = (event) => setMatches(event.matches);

    setMatches(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return matches;
}

export default function AdminLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsedPref, setCollapsedPref] = useState(readCollapsed);
  const isDesktop = useIsDesktop();
  const { pathname } = useLocation();
  const mainRef = useRef(null);

  // The icon-only rail exists on desktop only; the mobile drawer is always full width.
  const collapsed = collapsedPref && isDesktop;

  const toggleCollapsed = useCallback(() => {
    setCollapsedPref((value) => {
      const next = !value;
      try {
        window.localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        // Storage can be unavailable (private mode); the toggle still works for this session.
      }
      return next;
    });
  }, []);

  const expandSidebar = useCallback(() => {
    setCollapsedPref(false);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, '0');
    } catch {
      // Ignore storage failures.
    }
  }, []);

  // Close the mobile drawer and jump back to the top after every navigation.
  useEffect(() => {
    setDrawerOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [pathname]);

  // A drawer left open must not survive a resize to desktop.
  useEffect(() => {
    if (isDesktop) setDrawerOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!drawerOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDrawerOpen(false);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <ThemeSync />
      <ChatRealtime />

      <div
        className={cn(
          'fixed inset-0 z-30 bg-slate-900/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden',
          drawerOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        onClick={() => setDrawerOpen(false)}
        aria-hidden="true"
      />

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-72 max-w-[85vw] border-r border-slate-200 bg-white',
          'transition-[transform,width] duration-300 ease-out motion-reduce:transition-none',
          'lg:static lg:z-auto lg:max-w-none lg:translate-x-0',
          collapsed ? 'lg:w-[4.75rem]' : 'lg:w-64',
          drawerOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        )}
      >
        <Sidebar
          collapsed={collapsed}
          onClose={() => setDrawerOpen(false)}
          onToggleCollapse={toggleCollapsed}
          onExpand={expandSidebar}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenuClick={() => setDrawerOpen(true)} />

        <main ref={mainRef} className="flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1600px] p-4 lg:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}