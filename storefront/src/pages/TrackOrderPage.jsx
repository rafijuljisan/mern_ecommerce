import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { fetchTracking, trackingKey } from '@/api/tracking';
import OrderList from '@/components/track/OrderList';
import OrderResult from '@/components/track/OrderResult';
import TrackForm from '@/components/track/TrackForm';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import { LOOKUP_MIN_LENGTH, looksLikePhone } from '@/config/tracking';
import usePageTitle from '@/hooks/usePageTitle';

const CRUMBS = [{ label: 'Home', to: '/' }, { label: 'Track order' }];

const orderPath = (orderNumber) => `/track-order/${encodeURIComponent(orderNumber)}`;

/**
 * /track-order and /track-order/:orderNumber.
 * The address bar only ever carries an order number (shareable). A phone number lives in the history
 * entry's state instead, so it never ends up in the URL, the browser history list or a referrer.
 */
export default function TrackOrderPage() {
  const { orderNumber } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();

  usePageTitle('Track your order');

  const phone = typeof state?.phone === 'string' ? state.phone : '';
  const lookup = orderNumber ? orderNumber.trim().toUpperCase() : phone;

  const { data, error, isFetching, refetch } = useQuery({
    queryKey: trackingKey(lookup),
    queryFn: () => fetchTracking(lookup),
    enabled: lookup.length >= LOOKUP_MIN_LENGTH,
    retry: false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const submit = (value) => {
    // The same lookup again means "refresh it".
    if (value.toUpperCase() === lookup) {
      refetch();
      return;
    }

    if (looksLikePhone(value)) navigate('/track-order', { state: { phone: value } });
    else navigate(orderPath(value.toUpperCase()));
  };

  return (
    <div className="sf-container pb-10 pt-5 sm:pt-8">
      <Breadcrumbs items={CRUMBS} />

      <div className="mx-auto max-w-2xl space-y-6">
        <header>
          <h1 className="text-3xl sm:text-4xl">Track your order</h1>
          <p className="mt-2 text-ink-soft">Enter your order number or phone number to see the latest status.</p>
        </header>

        {/* A new lookup is a new form: it starts with that lookup typed in. */}
        <TrackForm key={lookup} initialValue={lookup} busy={isFetching} error={error?.message ?? null} onSubmit={submit} />

        <div aria-live="polite" className="space-y-6">
          {data?.type === 'order' && <OrderResult order={data.order} />}
          {data?.type === 'list' && <OrderList orders={data.orders} onSelect={(number) => navigate(orderPath(number))} />}
        </div>
      </div>
    </div>
  );
}