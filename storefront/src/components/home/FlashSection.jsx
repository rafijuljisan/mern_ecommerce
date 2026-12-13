import { useMemo, useState } from 'react';
import { Zap } from 'lucide-react';
import ProductGrid from '@/components/product/ProductGrid';
import Countdown from '@/components/ui/Countdown';
import Reveal from '@/components/ui/Reveal';
import SectionHeader from '@/components/ui/SectionHeader';
import useProducts from '@/hooks/useProducts';

/** Running flash sales with a live countdown to the one ending first. */
export default function FlashSection() {
  const { data, isLoading, isError, refetch } = useProducts({ flash: true, limit: 10, sort: 'featured' });
  const [ended, setEnded] = useState(false);
  const products = data?.items ?? [];

  const endsAt = useMemo(() => {
    const times = products.map((product) => product.flashEndsAt).filter(Boolean).map((value) => new Date(value).getTime());
    return times.length ? new Date(Math.min(...times)).toISOString() : null;
  }, [products]);

  if (isError || (!isLoading && products.length === 0)) return null;

  return (
    <section className="sf-container sf-section">
      <Reveal>
        <div className="sf-flash">
          <SectionHeader
            eyebrow="Limited time"
            title={
              <span className="inline-flex items-center gap-2">
                <Zap className="size-6 fill-current text-accent-2" aria-hidden="true" />
                Flash sale
              </span>
            }
            href="/flash-sale"
          >
            {endsAt && !ended && (
              <Countdown
                endsAt={endsAt}
                onEnd={() => {
                  setEnded(true);
                  refetch();
                }}
              />
            )}
          </SectionHeader>
          <ProductGrid products={products} loading={isLoading} />
        </div>
      </Reveal>
    </section>
  );
}