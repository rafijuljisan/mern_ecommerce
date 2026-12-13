import { useEffect, useState } from 'react';
import useBuyActions from '@/hooks/useBuyActions';
import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';

/** Phone-only bar with the price and an Order now button; slides in once the main buy buttons have scrolled away. */
export default function StickyBuyBar({ product, selection, watchRef }) {
  const money = useMoney();
  const { buyNow } = useBuyActions();
  const [visible, setVisible] = useState(false);
  const { priceInfo, variant, qty, inStock, needsChoice, validate } = selection;

  useEffect(() => {
    const target = watchRef.current;
    if (!target || !('IntersectionObserver' in window)) return undefined;

    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0), {
      threshold: 0,
    });
    observer.observe(target);
    return () => observer.disconnect();
  }, [watchRef]);

  const onClick = () => {
    if (validate()) buyNow({ product, variant, qty });
    else watchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className={cn('sf-sticky-buy md:hidden', visible && 'is-on')} inert={!visible}>
      <div className="min-w-0 flex-1 leading-tight">
        <small className="block truncate text-xs text-ink-soft">
          {product.name}
          {variant ? ` · ${variant.attributeValue}` : ''}
        </small>
        <b className="text-lg font-extrabold text-accent-ink">
          {priceInfo.range ? `${money(priceInfo.range[0])}+` : money(priceInfo.price)}
        </b>
      </div>
      <button type="button" onClick={onClick} disabled={!inStock} className="sf-btn sf-btn--primary">
        {!inStock ? 'Sold out' : needsChoice ? 'Choose option' : 'Order now'}
      </button>
    </div>
  );
}