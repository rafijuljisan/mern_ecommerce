import { useLocation, useNavigate } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import { CART_PATH } from '@/config/navigation';
import useCart from '@/hooks/useCart';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import useQuickCheckout from '@/hooks/useQuickCheckout';
import useSettings from '@/hooks/useSettings';

/** Floating "N items · total" button on the right edge that opens the quick-checkout drawer. */
export default function QuickCheckoutButton() {
  const { open, openQuick } = useQuickCheckout();
  const { lines, count } = useCart();
  const { lang, t } = useLanguage();
  const money = useMoney();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { settings } = useSettings();
  const fullPages = settings.checkout.fullEnabled;

  // Not needed where the page itself is the cart / checkout / receipt.
  if (open || /^\/(cart|checkout|order)(\/|$)/.test(pathname)) return null;

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const label = t('fab_items', { count });

  return (
    <button
      type="button"
      className="co-fab"
      lang={lang}
      onClick={() => (fullPages ? navigate(CART_PATH) : openQuick('cart'))}
      aria-label={`${fullPages ? t('fab_view_cart') : t('fab_open_quick')}, ${label}`}
    >
      <span className="co-fab__top">
        <ShoppingBag className="size-4 sm:size-6" aria-hidden="true" />
        {label}
      </span>
      <span className="co-fab__total">{money(subtotal)}</span>
    </button>
  );
}