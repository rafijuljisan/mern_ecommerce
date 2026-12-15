import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, RefreshCw, ShoppingBag, X } from 'lucide-react';
import CartLineItem from '@/components/cart/CartLineItem';
import CheckoutFields from '@/components/checkout/CheckoutFields';
import CheckoutScroller from '@/components/checkout/CheckoutScroller';
import CheckoutSummary from '@/components/checkout/CheckoutSummary';
import CouponBox from '@/components/checkout/CouponBox';
import CustomerConflictDialog from '@/components/checkout/CustomerConflictDialog';
import FormMessage from '@/components/checkout/FormMessage';
import LanguageSwitcher from '@/components/checkout/LanguageSwitcher';
import OrderTotals from '@/components/checkout/OrderTotals';
import PaymentMethods from '@/components/checkout/PaymentMethods';
import PlaceOrderButton from '@/components/checkout/PlaceOrderButton';
import TermsCheckbox from '@/components/checkout/TermsCheckbox';
import { CART_PATH, CHECKOUT_PATH } from '@/config/navigation';
import useCart from '@/hooks/useCart';
import useCheckoutController from '@/hooks/useCheckoutController';
import useLanguage from '@/hooks/useLanguage';
import useMoney from '@/hooks/useMoney';
import useQuickCheckout from '@/hooks/useQuickCheckout';
import useSettings from '@/hooks/useSettings';
import { indexQuote, localKey } from '@/lib/checkout';

const FORM_ID = 'qc-form';

function Empty({ onClose }) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-accent-100 text-accent-ink">
        <ShoppingBag className="size-6" aria-hidden="true" />
      </span>
      <p className="font-semibold">{t('cart_empty_short')}</p>
      <Link to="/shop" onClick={onClose} className="text-sm font-bold text-accent-ink hover:underline">
        {t('continue_shopping_arrow')}
      </Link>
    </div>
  );
}

/**
 * The quick-checkout drawer: review the cart, then order in the same panel. It is always available
 * (also when the full /cart and /checkout pages are on), and uses exactly the same fields, pricing
 * and rules as /checkout through useCheckoutController.
 */
export default function QuickCheckoutDrawer() {
  const { open, step, setStep, close } = useQuickCheckout();
  const { settings } = useSettings();
  const { lang, t } = useLanguage();
  const { setQuantity, remove } = useCart();
  const money = useMoney();
  const { pathname } = useLocation();
  const panel = useRef(null);

  const ctl = useCheckoutController({ source: 'quick_checkout', active: open, trackCheckout: open && step === 'form', onPlaced: close });
  const { lines, quote, config, configQuery } = ctl;

  // Any navigation (a product link, "Go to full checkout", the order success redirect) closes the drawer.
  useEffect(() => {
    close();
  }, [pathname, close]);

  useEffect(() => {
    if (!open) return undefined;

    const previous = document.activeElement;
    panel.current?.focus();

    const onKey = (event) => {
      if (event.key === 'Escape' && !document.querySelector('.co-modal')) close();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open, close]);

  if (!open) return null;

  const empty = lines.length === 0;
  const data = quote.data;
  const blocked = Boolean(data && !data.canCheckout);
  const priced = indexQuote(data);
  const subtotal = data ? data.summary.subtotal : lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const fullEnabled = settings.checkout.fullEnabled;

  return (
    <>
      <div className="co-backdrop" onClick={close} aria-hidden="true" />

      <aside
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        lang={lang}
        aria-label={step === 'form' && !empty ? t('checkout') : t('shopping_cart')}
        className="co-drawer"
      >
        <header className="co-drawer__head">
          {step === 'form' && !empty ? (
            <button type="button" onClick={() => setStep('cart')} className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wide hover:text-accent-ink">
              <ArrowLeft className="size-5" aria-hidden="true" />
              {t('checkout')}
            </button>
          ) : (
            <h2 className="text-sm font-bold uppercase tracking-wide">{t('shopping_cart')}</h2>
          )}
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <button type="button" onClick={close} className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-soft hover:text-ink">
              {t('close')}
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {empty ? (
          <Empty onClose={close} />
        ) : step === 'cart' ? (
          <>
            <div className="co-drawer__body">
              <ul className="space-y-3">
                {lines.map((line) => (
                  <li key={localKey(line)} className="rounded-card border border-line p-3">
                    <CartLineItem compact line={line} priced={priced.get(localKey(line))} onQuantity={setQuantity} onRemove={remove} />
                  </li>
                ))}
              </ul>
            </div>

            <footer className="co-drawer__foot space-y-3">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-soft">{t('subtotal')}</span>
                <span className="text-lg font-bold tabular-nums">{money(subtotal)}</span>
              </div>
              {blocked && <p className="text-xs text-danger">{t('remove_unavailable_short')}</p>}
              <button type="button" className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block" disabled={blocked} onClick={() => setStep('form')}>
                {t('checkout')}
              </button>
              {fullEnabled && (
                <Link to={CART_PATH} className="block text-center text-sm font-semibold text-accent-ink hover:underline">
                  {t('view_full_cart')}
                </Link>
              )}
            </footer>
          </>
        ) : configQuery.isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
            <RefreshCw className="size-6 text-ink-faint" aria-hidden="true" />
            <p className="font-semibold">{t('checkout_load_error_title')}</p>
            <button type="button" className="sf-btn sf-btn--primary" onClick={() => configQuery.refetch()}>
              {t('try_again')}
            </button>
          </div>
        ) : !config ? (
          <div className="co-drawer__body space-y-3" aria-busy="true" aria-label={t('loading_checkout')}>
            <div className="h-24 animate-pulse rounded-card bg-sunken" />
            <div className="h-64 animate-pulse rounded-card bg-sunken" />
          </div>
        ) : (
          <>
            <div className="co-drawer__body">
              <form
                id={FORM_ID}
                noValidate
                className="space-y-5"
                onSubmit={(event) => {
                  event.preventDefault();
                  ctl.submit();
                }}
              >
                <div className="rounded-card border border-line p-3">
                  <CheckoutSummary lines={lines} quote={quote} />
                </div>

                <CheckoutFields ctl={ctl} compact />
                <PaymentMethods ctl={ctl} />
                <CouponBox ctl={ctl} />
                <OrderTotals quote={quote} />
                <TermsCheckbox ctl={ctl} />
                <FormMessage message={ctl.message} />
                <CheckoutScroller placement="quick_checkout" />
              </form>
            </div>

            <footer className="co-drawer__foot space-y-3">
              <PlaceOrderButton ctl={ctl} form={FORM_ID} />
              {fullEnabled && (
                <p className="text-center text-xs text-ink-faint">
                  {t('prefer_full_form')}{' '}
                  <Link to={CHECKOUT_PATH} className="font-bold text-accent-ink hover:underline">
                    {t('go_full_checkout')}
                  </Link>
                </p>
              )}
            </footer>
          </>
        )}
      </aside>

      <CustomerConflictDialog ctl={ctl} />
    </>
  );
}