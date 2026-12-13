import { useState } from 'react';
import { Zap } from 'lucide-react';
import ShopListing from '@/components/shop/ShopListing';
import Countdown from '@/components/ui/Countdown';
import useProducts from '@/hooks/useProducts';
import usePageTitle from '@/hooks/usePageTitle';

const FLASH_SORTS = [
  { value: 'ending_soon', label: 'Ending soon' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest first' },
];

/** All running flash-sale products, with a countdown to the first deal that ends. */
export default function FlashSalePage() {
  usePageTitle('Flash sale');
  const [ended, setEnded] = useState(false);

  // The countdown needs the earliest end time across the whole sale, not just the current page.
  const { data, refetch } = useProducts({ flash: true, sort: 'ending_soon', limit: 1 });
  const endsAt = data?.items?.[0]?.flashEndsAt ?? null;

  return (
    <ShopListing
      title={
        <span className="inline-flex items-center gap-2.5">
          <Zap className="size-8 fill-current text-accent-2" aria-hidden="true" />
          Flash sale
        </span>
      }
      eyebrow="Limited time offers"
      intro="Grab huge discounts before time runs out."
      crumbs={[{ label: 'Home', to: '/' }, { label: 'Flash sale' }]}
      fixedParams={{ flash: true }}
      sortOptions={FLASH_SORTS}
      defaultSort="ending_soon"
      pageSize={20}
      withFilters={false}
      headerExtra={
        endsAt && !ended ? (
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-ink-soft">Ends in</span>
            <Countdown
              endsAt={endsAt}
              onEnd={() => {
                setEnded(true);
                refetch();
              }}
            />
          </div>
        ) : null
      }
    />
  );
}