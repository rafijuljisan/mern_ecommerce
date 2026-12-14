import { useCallback, useMemo, useState } from 'react';
import { QuickCheckoutContext } from '@/context/quick-checkout-context';
import useBodyLock from '@/hooks/useBodyLock';

/** Open / closed state of the quick-checkout drawer. step: "cart" (review) | "form" (delivery details). */
export default function QuickCheckoutProvider({ children }) {
  const [state, setState] = useState({ open: false, step: 'cart' });

  const openQuick = useCallback((step = 'cart') => setState({ open: true, step }), []);
  const setStep = useCallback((step) => setState((current) => ({ ...current, step })), []);
  const close = useCallback(() => setState((current) => (current.open ? { ...current, open: false } : current)), []);

  useBodyLock(state.open);

  const value = useMemo(() => ({ ...state, openQuick, setStep, close }), [state, openQuick, setStep, close]);

  return <QuickCheckoutContext.Provider value={value}>{children}</QuickCheckoutContext.Provider>;
}
