import { useMemo } from 'react';
import { ChevronDown } from 'lucide-react';
import ReviewsPanel from '@/components/pdp/ReviewsPanel';
import RichText from '@/components/ui/RichText';
import { cn } from '@/lib/utils';

function Specs({ attributes }) {
  return (
    <dl className="pdp-specs">
      {attributes.map((attribute) => (
        <div key={`${attribute.key}-${attribute.value}`} className="pdp-specs__row">
          <dt>{attribute.key}</dt>
          <dd>{attribute.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Faq({ faqs }) {
  return (
    <div className="pdp-faq">
      {faqs.map((faq, index) => (
        <details key={`${faq.question}-${index}`} className="pdp-faq__item" open={index === 0}>
          <summary>
            <span>{faq.question}</span>
            <ChevronDown className="size-4" aria-hidden="true" />
          </summary>
          <p>{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** The FAQ as its own card under the tabs (the classic page shows it this way). */
export function FaqCard({ product }) {
  if (!product.faqs.length) return null;

  return (
    <section className="pdp-faqcard" aria-labelledby="pdp-faq-title">
      <h2 id="pdp-faq-title">Frequently Asked Questions</h2>
      <p>Answers to common questions about this product.</p>
      <Faq faqs={product.faqs} />
    </section>
  );
}

/**
 * Description / specifications / FAQ / reviews.
 * mode: "tabs" (underlined tabs) | "pills" (segmented pills) | "accordion" (one section open at a time).
 * include: only these section ids. labels: rename a section (e.g. { description: 'Product Details' }).
 * `value` is the open section id (null = the first one, "" = all closed in accordion mode).
 */
export default function ProductSections({
  product,
  mode = 'tabs',
  include,
  labels = {},
  value = null,
  onChange,
  id = 'pdp-sections',
  className,
}) {
  const sections = useMemo(
    () =>
      [
        product.description && { id: 'description', label: labels.description ?? 'Description', node: <RichText html={product.description} className="pdp-rich" /> },
        product.attributes.length > 0 && { id: 'specs', label: 'Specifications', node: <Specs attributes={product.attributes} /> },
        product.faqs.length > 0 && { id: 'faq', label: 'FAQ', node: <Faq faqs={product.faqs} /> },
        {
          id: 'reviews',
          label: product.rating.count > 0 ? `Reviews (${product.rating.count})` : 'Reviews',
          node: <ReviewsPanel product={product} />,
        },
      ].filter((section) => section && (!include || include.includes(section.id))),
    [product, include, labels.description]
  );

  const active = value === '' ? '' : sections.some((section) => section.id === value) ? value : sections[0].id;

  if (mode === 'accordion') {
    return (
      <section id={id} className={cn('pdp-sections pdp-sections--accordion', className)} aria-label="Product details">
        {sections.map((section) => {
          const open = section.id === active;
          return (
            <div key={section.id} className={cn('pdp-acc', open && 'is-open')}>
              <h2 className="pdp-acc__head">
                <button
                  type="button"
                  id={`${id}-tab-${section.id}`}
                  aria-expanded={open}
                  aria-controls={`${id}-panel-${section.id}`}
                  onClick={() => onChange(open ? '' : section.id)}
                >
                  <span>{section.label}</span>
                  <ChevronDown className="size-5" aria-hidden="true" />
                </button>
              </h2>
              {open && (
                <div id={`${id}-panel-${section.id}`} role="region" aria-labelledby={`${id}-tab-${section.id}`} className="pdp-panel">
                  {section.node}
                </div>
              )}
            </div>
          );
        })}
      </section>
    );
  }

  return (
    <section id={id} className={cn('pdp-sections', `pdp-sections--${mode}`, className)} aria-label="Product details">
      <div className="pdp-tabs sf-noscrollbar" role="tablist">
        {sections.map((section) => (
          <button
            key={section.id}
            type="button"
            role="tab"
            id={`${id}-tab-${section.id}`}
            aria-selected={section.id === active}
            aria-controls={`${id}-panel-${section.id}`}
            className={cn('pdp-tab', section.id === active && 'is-active')}
            onClick={() => onChange(section.id)}
          >
            {section.label}
          </button>
        ))}
      </div>

      {sections.map(
        (section) =>
          section.id === active && (
            <div key={section.id} role="tabpanel" id={`${id}-panel-${section.id}`} aria-labelledby={`${id}-tab-${section.id}`} className="pdp-panel">
              {section.node}
            </div>
          )
      )}
    </section>
  );
}
