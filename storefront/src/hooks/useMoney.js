import { useMemo } from 'react';
import useSettings from '@/hooks/useSettings';
import { createMoneyFormatter } from '@/lib/format';

/** Returns formatMoney(value) using the store's currency symbol setting. */
export default function useMoney() {
  const { settings } = useSettings();
  return useMemo(() => createMoneyFormatter(settings.store.currency), [settings.store.currency]);
}