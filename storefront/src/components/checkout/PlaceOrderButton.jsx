import { Loader2, Lock } from 'lucide-react';
import useMoney from '@/hooks/useMoney';

/** Submit button. `form` is the id of the <form> it belongs to (the drawer keeps it in a footer outside the form). */
export default function PlaceOrderButton({ ctl, form }) {
  const money = useMoney();
  const { submitting, quote } = ctl;
  const blocked = Boolean(quote.data && !quote.data.canCheckout);

  return (
    <div className="space-y-2">
      <button type="submit" form={form} className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block" disabled={submitting || blocked}>
        {submitting ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Lock className="size-5" aria-hidden="true" />}
        {submitting ? 'Placing your order…' : `Place order${quote.data ? ` · ${money(quote.data.summary.total)}` : ''}`}
      </button>
      {blocked && <p className="text-center text-xs text-danger">Remove the unavailable items from your cart to continue.</p>}
    </div>
  );
}
