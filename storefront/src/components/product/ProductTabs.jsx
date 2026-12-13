import { ChevronDown } from 'lucide-react';
import ReviewsPanel from '@/components/reviews/ReviewsPanel';
import RichText from '@/components/ui/RichText';
import { cn } from '@/lib/utils';

/** Description, specifications, FAQ and reviews. The active tab is controlled so "Reviews" links can open it. */
export default function ProductTabs({ product, tab, onTab }) {
  const tabs = [
    product.description && { id: 'description', label: 'Description' },
    product.attributes.length > 0 && { id: 'specs', label: 'Specifications' },
    product.faqs.length > 0 && { id: 'faq', label: `FAQ (${product.faqs.length})` },
    { id: 'reviews', label: `Reviews${product.rating.count ? ` (${product.rating.count})` : ''}` },
  ].filter(Boolean);

  const active = tabs.some((item) => item.id === tab) ? tab : tabs[0].id;

  return (
    <section id="product-tabs" className="scroll-mt-32">
      <div className="sf-noscrollbar -mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={active === item.id}
            aria-controls={`panel-${item.id}`}
            onClick={() => onTab(item.id)}
            className={cn('sf-tab-btn', active === item.id && 'is-on')}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="pt-7" role="tabpanel" id={`panel-${active}`} aria-labelledby={`tab-${active}`}>
        {active === 'description' && <RichText html={product.description} className="max-w-3xl" />}

        {active === 'specs' && (
          <dl className="sf-panel max-w-3xl divide-y divide-line overflow-hidden">
            {product.attributes.map((attribute) => (
              <div key={attribute.key} className="grid grid-cols-[minmax(0,10rem)_1fr] gap-4 px-5 py-3.5 text-sm odd:bg-sunken/50">
                <dt className="font-semibold text-ink-soft">{attribute.key}</dt>
                <dd className="font-medium">{attribute.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {active === 'faq' && (
          <div className="max-w-3xl space-y-3">
            {product.faqs.map((faq, index) => (
              <details key={`${faq.question}-${index}`} className="sf-faq sf-panel group" open={index === 0}>
                <summary>
                  <span className="font-semibold">{faq.question}</span>
                  <ChevronDown className="size-5 shrink-0 text-ink-faint transition-transform group-open:rotate-180" aria-hidden="true" />
                </summary>
                <p className="whitespace-pre-line px-5 pb-5 leading-relaxed text-ink-soft">{faq.answer}</p>
              </details>
            ))}
          </div>
        )}

        {active === 'reviews' && <ReviewsPanel product={product} />}
      </div>
    </section>
  );
}