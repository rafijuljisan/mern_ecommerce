import { useContext } from 'react';
import { SettingsContext } from '@/context/settings-context';

/** { settings, look, raw, isFetching, refresh } for the whole storefront. */
export default function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings must be used inside <SettingsProvider>');
  return context;
}