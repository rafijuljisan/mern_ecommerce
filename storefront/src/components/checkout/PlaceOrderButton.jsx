import { Loader2, Lock } from 'lucide-react';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';

/** Submit button. `form` is the id of the <form> it belongs to (the drawer keeps it in a footer outside the form). */
export default function PlaceOrderButton({ ctl, form }) {
  const { t } = useLanguage();
  const money = useMoney();
  const { submitting, quote } = ctl;
  const blocked = Boolean(quote.data && !quote.data.canCheckout);

  return (
    <div className="space-y-2">
      <button type="submit" form={form} className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block" disabled={submitting || blocked}>
        {submitting ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Lock className="size-5" aria-hidden="true" />}
        {submitting ? t('placing_order') : `${t('place_order')}${quote.data ? ` · ${money(quote.data.summary.total)}` : ''}`}
      </button>
      {blocked && <p className="text-center text-xs text-danger">{t('remove_unavailable')}</p>}
    </div>
  );
}