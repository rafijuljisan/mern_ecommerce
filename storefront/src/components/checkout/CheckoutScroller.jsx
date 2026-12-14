import { useMemo } from 'react';
import Marquee from '@/components/layout/Marquee';
import useSettings from '@/hooks/useSettings';

/** The admin's announcement ticker, shown on the checkout page or in the drawer when those placements are switched on. */
export default function CheckoutScroller({ placement = 'checkout', className }) {
  const { settings } = useSettings();
  const { scroller } = settings;

  const messages = useMemo(() => scroller.text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean), [scroller.text]);
  const show = scroller.enabled && (placement === 'quick_checkout' ? scroller.showQuickCheckout : scroller.showCheckout);

  if (!show || messages.length === 0) return null;
  return <Marquee messages={messages} className={className} />;
}
