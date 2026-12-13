import { useEffect, useState } from 'react';
import { Check, Phone, Share2, Truck } from 'lucide-react';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

function whatsappLink(value) {
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) return value;
  const digits = value.replace(/\D/g, '');
  return digits ? `https://wa.me/${digits}` : null;
}

function ShareButton({ product }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const share = async () => {
    const url = `${window.location.origin}/shop/${product.slug}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: product.name, url });
        return;
      } catch (error) {
        if (error?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* clipboard blocked: nothing else to try */
    }
  };

  return (
    <button type="button" className="pdp-share" onClick={share}>
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      {copied ? 'Link copied' : 'Share'}
    </button>
  );
}

/**
 * Delivery note, contact buttons, payment methods, tags and share.
 * variant: "list" (classic) | "chips" (glass) | "cards" (caravan): same content, different look (see pdp.css).
 */
export default function ProductExtras({ ctx, variant = 'list', className }) {
  const { product } = ctx;
  const { settings } = useSettings();
  const money = useMoney();

  const { shipping, chrome, social, store } = settings;
  const whatsapp = whatsappLink(social.whatsapp);
  const phone = store.phone ? `tel:${store.phone.replace(/[^\d+]/g, '')}` : null;

  const delivery = [];
  if (product.isFreeShipping) delivery.push('Free delivery on this product');
  else if (shipping.freeAbove > 0) delivery.push(`Free delivery on orders above ${money(shipping.freeAbove)}`);
  if (shipping.cost > 0 && !product.isFreeShipping) delivery.push(`Delivery from ${money(shipping.cost)}`);

  return (
    <div className={cn('pdp-extras', `pdp-extras--${variant}`, className)}>
      {delivery.length > 0 && (
        <div className="pdp-extra pdp-extra--delivery">
          <Truck className="size-5" aria-hidden="true" />
          <ul>
            {delivery.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {(whatsapp || phone) && (
        <div className="pdp-extra pdp-extra--contact">
          <span className="pdp-label">Need help ordering?</span>
          <div className="pdp-extra__buttons">
            {whatsapp && (
              <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="pdp-pill">
                WhatsApp
              </a>
            )}
            {phone && (
              <a href={phone} className="pdp-pill">
                <Phone className="size-3.5" aria-hidden="true" />
                Call us
              </a>
            )}
          </div>
        </div>
      )}

      {chrome.paymentMethods.length > 0 && (
        <div className="pdp-extra pdp-extra--payments">
          <span className="pdp-label">Pay with</span>
          <div className="pdp-extra__buttons">
            {chrome.paymentMethods.map((method) => (
              <span key={method} className="pdp-pill pdp-pill--static">
                {method}
              </span>
            ))}
          </div>
        </div>
      )}

      {product.tags.length > 0 && (
        <div className="pdp-extra pdp-extra--tags">
          {product.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      )}

      <ShareButton product={product} />
    </div>
  );
}
