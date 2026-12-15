import { Link } from 'react-router-dom';
import { ArrowRight, ShoppingBag } from 'lucide-react';
import CartLineItem from '@/components/cart/CartLineItem';
import LanguageSwitcher from '@/components/checkout/LanguageSwitcher';
import EmptyState from '@/components/ui/EmptyState';
import useCart from '@/hooks/useCart';
import useCartQuote from '@/hooks/useCartQuote';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import useSeo from '@/hooks/useSeo';
import { CHECKOUT_PATH } from '@/config/navigation';
import { indexQuote, localKey } from '@/lib/checkout';
import { cn } from '@/lib/utils';

/** /cart. Only reachable when "Full cart and checkout pages" is on (see RequireFullCheckout). */
export default function CartPage() {
  const { lang, t } = useLanguage();
  useSeo({ title: t('cart_title'), noindex: true });

  const { lines, setQuantity, remove } = useCart();
  const money = useMoney();
  const quote = useCartQuote({ lines });
  const priced = indexQuote(quote.data);

  if (lines.length === 0) {
    return (
      <div className="sf-container py-12" lang={lang}>
        <EmptyState icon={ShoppingBag} title={t('cart_empty_title')} text={t('cart_empty_text')}>
          <Link to="/shop" className="sf-btn sf-btn--primary">
            {t('continue_shopping')}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const data = quote.data;
  const blocked = Boolean(data && !data.canCheckout);

  return (
    <div className="sf-container py-8" lang={lang}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">{t('cart_title')}</h1>
        <LanguageSwitcher />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start">
        <ul className="sf-panel divide-y divide-line">
          {lines.map((line) => (
            <li key={localKey(line)} className="p-4 sm:p-5">
              <CartLineItem line={line} priced={priced.get(localKey(line))} onQuantity={setQuantity} onRemove={remove} />
            </li>
          ))}
        </ul>

        <aside className="sf-panel space-y-4 p-5 sm:p-6 lg:sticky lg:top-28">
          <h2 className="text-base">{t('order_summary')}</h2>

          <dl className={cn('space-y-2 text-sm transition-opacity', quote.isFetching && 'opacity-60')}>
            <div className="flex justify-between gap-4">
              <dt className="text-ink-soft">{data ? t('subtotal_items', { count: data.summary.itemCount }) : t('subtotal')}</dt>
              <dd className="font-semibold tabular-nums">{data ? money(data.summary.subtotal) : '…'}</dd>
            </div>
            <p className="text-xs text-ink-faint">{t('delivery_calc_note')}</p>
          </dl>

          {blocked && <p className="text-sm text-danger">{t('items_unavailable')}</p>}
          {quote.isError && <p className="text-sm text-danger">{t('quote_error')}</p>}

          {blocked ? (
            <button type="button" className="sf-btn sf-btn--off sf-btn--lg sf-btn--block" disabled>
              {t('proceed_checkout')}
            </button>
          ) : (
            <Link to={CHECKOUT_PATH} className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block">
              {t('proceed_checkout')}
              <ArrowRight className="size-5" aria-hidden="true" />
            </Link>
          )}

          <Link to="/shop" className="block text-center text-sm font-semibold text-accent-ink hover:underline">
            {t('continue_shopping')}
          </Link>
        </aside>
      </div>
    </div>
  );
}