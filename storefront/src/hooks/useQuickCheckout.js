import { useContext } from 'react';
import { QuickCheckoutContext } from '@/context/quick-checkout-context';

/** { open, step, openQuick(step), setStep(step), close() } */
export default function useQuickCheckout() {
  const context = useContext(QuickCheckoutContext);
  if (!context) throw new Error('useQuickCheckout must be used inside <QuickCheckoutProvider>');
  return context;
}
