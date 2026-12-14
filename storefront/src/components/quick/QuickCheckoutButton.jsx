import { useLocation } from 'react-router-dom';
import { ShoppingBag } from 'lucide-react';
import useCart from '@/hooks/useCart';
import useMoney from '@/hooks/useMoney';
import useQuickCheckout from '@/hooks/useQuickCheckout';

/** Floating "N items · total" button on the right edge that opens the quick-checkout drawer. */
export default function QuickCheckoutButton() {
  const { open, openQuick } = useQuickCheckout();
  const { lines, count } = useCart();
  const money = useMoney();
  const { pathname } = useLocation();

  // Not needed where the page itself is the cart / checkout / receipt.
  if (open || /^\/(cart|checkout|order)(\/|$)/.test(pathname)) return null;

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return (
    <button type="button" className="co-fab" onClick={() => openQuick('cart')} aria-label={`Open quick checkout, ${count} ${count === 1 ? 'item' : 'items'}`}>
      <span className="co-fab__top">
        <ShoppingBag className="size-4 sm:size-6" aria-hidden="true" />
        {count} {count === 1 ? 'Item' : 'Items'}
      </span>
      <span className="co-fab__total">{money(subtotal)}</span>
    </button>
  );
}
