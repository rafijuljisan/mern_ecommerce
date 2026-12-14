import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Phone, RotateCcw, ShieldCheck, ShoppingBag, Truck, Zap } from 'lucide-react';
import { QuantityStepper } from '@/components/pdp/BuyControls';
import { CART_PATH } from '@/config/navigation';
import useSettings from '@/hooks/useSettings';
import { telHref, whatsappHref } from '@/lib/contact';

const WHATSAPP_PATH =
  'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z';
const FACEBOOK_PATH =
  'M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z';

const Brand = ({ path, className }) => (
  <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d={path} />
  </svg>
);

/** "Quantity" label above the compact stepper. */
export function QtyField({ ctx }) {
  const { selection } = ctx;
  if (selection.isOut) return null;

  return (
    <div className="pdp-qtyfield">
      <span className="pdp-label">Quantity</span>
      <QuantityStepper value={selection.quantity} onChange={selection.setQuantity} />
    </div>
  );
}

/** Add to cart (outline) + Buy now (orange, shimmer), side by side. */
export function ActionGrid({ ctx }) {
  const { selection, purchase } = ctx;
  const stockError = purchase.errorKind === 'stock' ? purchase.error : '';

  return (
    <div className="pdp-actionbox">
      {selection.isOut ? (
        <button type="button" className="pdp-btn pdp-btn--off" disabled>
          Sold out
        </button>
      ) : (
        <div className="pdp-agrid">
          <button type="button" className="pdp-btn pdp-btn--cart pdp-actions__cart" onClick={purchase.addToCart}>
            {purchase.added ? <Check className="pdp-btn__icon" aria-hidden="true" /> : <ShoppingBag className="pdp-btn__icon" aria-hidden="true" />}
            {purchase.added ? 'ADDED' : 'ADD TO CART'}
          </button>
          <button type="button" className="pdp-btn pdp-btn--buy pdp-actions__buy" onClick={purchase.buyNow}>
            <span className="pdp-shimmer" aria-hidden="true" />
            <Zap className="pdp-btn__icon pdp-bolt" aria-hidden="true" />
            BUY NOW
          </button>
        </div>
      )}

      <div className="pdp-actions__status" aria-live="polite">
        {purchase.added && (
          <Link to={CART_PATH} className="pdp-actions__view">
            Added to your cart. View cart →
          </Link>
        )}
        {stockError && (
          <p className="pdp-error" role="alert">
            {stockError}
          </p>
        )}
      </div>
    </div>
  );
}

/** "Order on WhatsApp" and "Call for order" (each only when the store has set it). */
export function ContactGrid({ ctx }) {
  const { product } = ctx;
  const { settings } = useSettings();

  const whatsapp = whatsappHref(settings.social.whatsapp, `I want to order: ${product.name}`);
  const phone = settings.store.phone;
  const tel = telHref(phone);
  if (!whatsapp && !tel) return null;

  return (
    <div className="pdp-agrid pdp-agrid--contact">
      {whatsapp && (
        <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="pdp-btn pdp-btn--wa">
          <Brand path={WHATSAPP_PATH} className="pdp-btn__icon" />
          <span>
            <span className="hidden sm:inline">Order On </span>WhatsApp
          </span>
        </a>
      )}
      {tel && (
        <a href={tel} className="pdp-btn pdp-btn--call">
          <span className="pdp-btn__row">
            <Phone className="pdp-btn__icon hidden sm:block" aria-hidden="true" />
            <span className="pdp-btn__phone">{phone}</span>
          </span>
          <small>Call for Order</small>
        </a>
      )}
    </div>
  );
}

/** Share on Facebook / WhatsApp, or copy the link. */
export function ShareRow({ product }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const url = `${window.location.origin}/shop/${product.slug}`;
  const encodedUrl = encodeURIComponent(url);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* clipboard blocked: nothing else to try */
    }
  };

  return (
    <div className="pdp-sharerow">
      <span className="pdp-sharerow__line" aria-hidden="true" />
      <span className="pdp-sharerow__label">Share</span>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="pdp-sharebtn pdp-sharebtn--fb"
        aria-label="Share on Facebook"
      >
        <Brand path={FACEBOOK_PATH} className="size-3.5" />
      </a>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(product.name)}%20${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        className="pdp-sharebtn pdp-sharebtn--wa"
        aria-label="Share on WhatsApp"
      >
        <Brand path={WHATSAPP_PATH} className="size-3.5" />
      </a>
      <button type="button" className="pdp-sharebtn pdp-sharebtn--copy" onClick={copy} aria-label={copied ? 'Link copied' : 'Copy link'}>
        {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
      </button>
    </div>
  );
}

export function TagList({ product }) {
  if (!product.tags.length) return null;

  return (
    <div className="pdp-taglist">
      {product.tags.map((tag) => (
        <span key={tag}>#{tag}</span>
      ))}
    </div>
  );
}

const TRUST = [
  { icon: Truck, title: 'Fast Delivery', sub: 'Across Bangladesh' },
  { icon: ShieldCheck, title: 'Secure Payment', sub: '100% Protected' },
  { icon: RotateCcw, title: 'Easy Returns', sub: '7-Day Policy' },
];

export function TrustBadges() {
  return (
    <div className="pdp-trust">
      <div className="pdp-trust__grid">
        {TRUST.map(({ icon: Icon, title, sub }) => (
          <div key={title} className="pdp-trust__item">
            <span className="pdp-trust__icon">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="pdp-trust__text">
              <strong>{title}</strong>
              <small>{sub}</small>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
