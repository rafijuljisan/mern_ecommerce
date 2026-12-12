import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PUBLIC_SETTINGS_KEY, fetchPublicSettings } from '@/api/settings';
import BootScreen from '@/components/system/BootScreen';
import { SettingsContext } from '@/context/settings-context';
import { assetUrl } from '@/lib/assets';
import { normalizeSettings, readCachedSettings, writeCachedSettings } from '@/lib/settings';
import { applyLook, resolveLook, watchColorScheme } from '@/lib/themeEngine';

function setFavicon(href) {
  if (!href) return;

  let link = document.querySelector('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.href = href;
}

/**
 * Loads GET /api/settings/public once, keeps it fresh, and drives the whole storefront look from it.
 * A cached copy from the last visit is shown immediately and refreshed in the background.
 */
export default function SettingsProvider({ children }) {
  const [cached] = useState(readCachedSettings);
  const [schemeTick, setSchemeTick] = useState(0);

  const query = useQuery({
    queryKey: PUBLIC_SETTINGS_KEY,
    queryFn: fetchPublicSettings,
    initialData: cached ?? undefined,
    initialDataUpdatedAt: 0, // cached data is shown at once but still counts as stale, so it refetches
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });

  const settings = useMemo(() => normalizeSettings(query.data ?? {}), [query.data]);

  // schemeTick makes "auto" mode re-resolve when the visitor's device switches light/dark.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const look = useMemo(() => resolveLook(settings.appearance), [settings.appearance, schemeTick]);

  useEffect(() => {
    if (query.data && query.dataUpdatedAt > 0) writeCachedSettings(query.data);
  }, [query.data, query.dataUpdatedAt]);

  useEffect(() => {
    applyLook(look);
  }, [look]);

  useEffect(() => {
    if (look.modeSetting !== 'auto') return undefined;
    return watchColorScheme(() => setSchemeTick((tick) => tick + 1));
  }, [look.modeSetting]);

  const { name, slogan, favicon } = settings.store;

  useEffect(() => {
    setFavicon(assetUrl(favicon, 'thumb'));
  }, [favicon]);

  // Default tab title; individual pages replace it once they exist.
  useEffect(() => {
    document.title = slogan ? `${name} – ${slogan}` : name;
  }, [name, slogan]);

  const value = useMemo(
    () => ({ settings, look, raw: query.data, isFetching: query.isFetching, refresh: query.refetch }),
    [settings, look, query.data, query.isFetching, query.refetch]
  );

  if (!query.data) return <BootScreen error={query.isError} onRetry={() => query.refetch()} />;

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}