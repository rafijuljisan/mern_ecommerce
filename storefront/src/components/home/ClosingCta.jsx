import { ArrowRight } from 'lucide-react';
import Reveal from '@/components/ui/Reveal';
import SmartLink from '@/components/ui/SmartLink';
import useSettings from '@/hooks/useSettings';

export default function ClosingCta() {
  const { settings } = useSettings();

  return (
    <section className="sf-container sf-section">
      <Reveal>
        <div className="sf-cta">
          <div className="max-w-xl space-y-2">
            <h2 className="text-2xl sm:text-3xl">Browse the full collection</h2>
            <p className="sf-cta__text">
              {settings.store.slogan || 'Find your next favourite from everything we have in stock.'}
            </p>
          </div>
          <SmartLink to="/shop" className="sf-btn sf-btn--primary sf-btn--lg shrink-0">
            Shop all products
            <ArrowRight className="size-4" aria-hidden="true" />
          </SmartLink>
        </div>
      </Reveal>
    </section>
  );
}