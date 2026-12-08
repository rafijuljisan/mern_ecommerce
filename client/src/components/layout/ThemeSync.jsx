import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { PUBLIC_SETTINGS_KEY, fetchPublicSettings } from '@/api/settings';
import { applyTheme } from '@/lib/theme';

/** Applies the saved store theme to the admin accent colour for every signed-in staff member. */
export default function ThemeSync() {
  const { data } = useQuery({
    queryKey: PUBLIC_SETTINGS_KEY,
    queryFn: fetchPublicSettings,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const theme = data?.store_theme;

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);

  return null;
}