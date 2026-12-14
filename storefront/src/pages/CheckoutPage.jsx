import { Link } from 'react-router-dom';
import { RefreshCw, ShoppingBag } from 'lucide-react';
import CheckoutFields from '@/components/checkout/CheckoutFields';
import CheckoutScroller from '@/components/checkout/CheckoutScroller';
import CheckoutSummary from '@/components/checkout/CheckoutSummary';
import CouponBox from '@/components/checkout/CouponBox';
import CustomerConflictDialog from '@/components/checkout/CustomerConflictDialog';
import FormMessage from '@/components/checkout/FormMessage';
import OrderTotals from '@/components/checkout/OrderTotals';
import PaymentMethods from '@/components/checkout/PaymentMethods';
import PlaceOrderButton from '@/components/checkout/PlaceOrderButton';
import TermsCheckbox from '@/components/checkout/TermsCheckbox';
import EmptyState from '@/components/ui/EmptyState';
import useCheckoutController from '@/hooks/useCheckoutController';
import useSeo from '@/hooks/useSeo';

const FORM_ID = 'co-form';

/** /checkout. Only reachable when "Full cart and checkout pages" is on (see RequireFullCheckout). */
export default function CheckoutPage() {
  useSeo({ title: 'Checkout', noindex: true });

  const ctl = useCheckoutController({ source: 'checkout' });
  const { lines, config, configQuery } = ctl;

  // The order was placed: the cart is already cleared and the redirect to the receipt is on its way.
  if (ctl.done) {
    return (
      <div className="grid min-h-[40vh] place-items-center" aria-busy="true" aria-label="Placing your order">
        <span className="size-8 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="sf-container py-12">
        <EmptyState icon={ShoppingBag} title="Your cart is empty" text="Add a product to your cart before checking out.">
          <Link to="/shop" className="sf-btn sf-btn--primary">
            Continue shopping
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (configQuery.isError) {
    return (
      <div className="sf-container py-12">
        <EmptyState icon={RefreshCw} title="Could not load checkout" text="Please check your connection and try again.">
          <button type="button" className="sf-btn sf-btn--primary" onClick={() => configQuery.refetch()}>
            Try again
          </button>
        </EmptyState>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="sf-container py-8" aria-busy="true" aria-label="Loading checkout">
        <div className="mb-6 h-9 w-40 animate-pulse rounded bg-sunken" />
        <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
          <div className="h-96 animate-pulse rounded-card bg-sunken" />
          <div className="h-96 animate-pulse rounded-card bg-sunken" />
        </div>
      </div>
    );
  }

  return (
    <div className="sf-container py-8">
      <h1 className="mb-6 text-2xl sm:text-3xl">Checkout</h1>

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
              Delivery details
            </h2>
            <CheckoutFields ctl={ctl} />
          </section>

          <section className="sf-panel p-5 sm:p-6">
            <PaymentMethods ctl={ctl} />
          </section>
        </div>

        <aside className="sf-panel space-y-5 p-5 sm:p-6 lg:sticky lg:top-28" aria-labelledby="co-summary">
          <h2 id="co-summary" className="text-base">
            Order summary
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
