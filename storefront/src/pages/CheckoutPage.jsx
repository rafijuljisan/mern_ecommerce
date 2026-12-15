import { Link } from 'react-router-dom';
import { RefreshCw, ShoppingBag } from 'lucide-react';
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
import EmptyState from '@/components/ui/EmptyState';
import useCheckoutController from '@/hooks/useCheckoutController';
import useLanguage from '@/hooks/useLanguage';
import useSeo from '@/hooks/useSeo';

const FORM_ID = 'co-form';

/** /checkout. Only reachable when "Full cart and checkout pages" is on (see RequireFullCheckout). */
export default function CheckoutPage() {
  const { lang, t } = useLanguage();
  useSeo({ title: t('checkout'), noindex: true });

  const ctl = useCheckoutController({ source: 'checkout' });
  const { lines, config, configQuery } = ctl;

  // The order was placed: the cart is already cleared and the redirect to the receipt is on its way.
  if (ctl.done) {
    return (
      <div className="grid min-h-[40vh] place-items-center" aria-busy="true" aria-label={t('placing_order_aria')}>
        <span className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="sf-container py-12" lang={lang}>
        <EmptyState icon={ShoppingBag} title={t('cart_empty_title')} text={t('checkout_empty_text')}>
          <Link to="/shop" className="sf-btn sf-btn--primary">
            {t('continue_shopping')}
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (configQuery.isError) {
    return (
      <div className="sf-container py-12" lang={lang}>
        <EmptyState icon={RefreshCw} title={t('checkout_load_error_title')} text={t('checkout_load_error_text')}>
          <button type="button" className="sf-btn sf-btn--primary" onClick={() => configQuery.refetch()}>
            {t('try_again')}
          </button>
        </EmptyState>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="sf-container py-8" aria-busy="true" aria-label={t('loading_checkout')}>
        <div className="mb-6 h-9 w-40 animate-pulse rounded bg-sunken" />
        <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
          <div className="h-96 animate-pulse rounded-card bg-sunken" />
          <div className="h-96 animate-pulse rounded-card bg-sunken" />
        </div>
      </div>
    );
  }

  return (
    <div className="sf-container py-8" lang={lang}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl">{t('checkout')}</h1>
        <LanguageSwitcher />
      </div>

      <form
        id={FORM_ID}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          ctl.submit();
        }}
        className="grid gap-6 lg:grid-cols-[1fr_24rem] lg:items-start xl:grid-cols-[1fr_28rem]"
      >
        <div className="space-y-6">
          <section className="sf-panel p-5 sm:p-6" aria-labelledby="co-details">
            <h2 id="co-details" className="mb-4 text-base">
              {t('delivery_details')}
            </h2>
            <CheckoutFields ctl={ctl} />
          </section>

          <section className="sf-panel p-5 sm:p-6">
            <PaymentMethods ctl={ctl} />
          </section>
        </div>

        <aside className="sf-panel space-y-5 p-5 sm:p-6 lg:sticky lg:top-28" aria-labelledby="co-summary">
          <h2 id="co-summary" className="text-base">
            {t('order_summary')}
          </h2>

          <CheckoutSummary lines={lines} quote={ctl.quote} />
          <CouponBox ctl={ctl} />
          <OrderTotals quote={ctl.quote} />
          <TermsCheckbox ctl={ctl} />
          <FormMessage message={ctl.message} />
          <PlaceOrderButton ctl={ctl} form={FORM_ID} />
          <CheckoutScroller placement="checkout" />
        </aside>
      </form>

      <CustomerConflictDialog ctl={ctl} />
    </div>
  );
}