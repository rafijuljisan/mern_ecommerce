import { Link } from 'react-router-dom';
import { Banknote, Link2, MessageCircle, Minus, Phone, Plus, RotateCcw, Share2, ShoppingBag, Truck, Zap } from 'lucide-react';
import VariantPicker from '@/components/product/VariantPicker';
import Countdown from '@/components/ui/Countdown';
import Stars from '@/components/ui/Stars';
import useBuyActions from '@/hooks/useBuyActions';
import useMoney from '@/hooks/useMoney';
import useSettings from '@/hooks/useSettings';
import useToast from '@/hooks/useToast';
import { cn } from '@/lib/utils';

function StockPill({ inStock, stockLeft }) {
  if (!inStock) return <span className="sf-pill sf-pill--danger">Out of stock</span>;
  if (stockLeft != null && stockLeft <= 5) return <span className="sf-pill sf-pill--warn">Only {stockLeft} left</span>;
  return <span className="sf-pill sf-pill--ok">In stock</span>;
}

/** Title, rating, price, options, quantity, buy buttons, delivery and contact info. */
export default function BuyBox({ product, selection, actionsRef, onJumpToReviews }) {
  const { settings } = useSettings();
  const money = useMoney();
  const toast = useToast();
  const { addToCart, buyNow } = useBuyActions();
  const { shipping, chrome, social, store } = settings;
  const { priceInfo, variants, variant, variantId, selectVariant, qty, setQty, maxQty, stockLeft, inStock, error, validate } = selection;

  const whatsapp = social.whatsapp.replace(/\D/g, '');
  const cod = chrome.paymentMethods.some((method) => /^(cod|cash)/i.test(method));
  const showSave = priceInfo.compare && product.discountPercent > 0;

  const delivery = product.isFreeShipping
    ? 'Free delivery on this product'
    : shipping.cost > 0
      ? `Delivery from ${money(shipping.cost)}${shipping.freeAbove > 0 ? ` · free over ${money(shipping.freeAbove)}` : ''}`
      : shipping.freeAbove > 0
        ? `Free delivery over ${money(shipping.freeAbove)}`
        : '';

  const selectionPayload = { product, variant, qty };
  const onAdd = () => validate() && addToCart(selectionPayload);
  const onBuy = () => validate() && buyNow(selectionPayload);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch {
      toast.error('Could not copy the link');
    }
  };

  const share = () => navigator.share?.({ title: product.name, url: window.location.href }).catch(() => {});

  return (
    <div className="space-y-6">
      <header className="space-y-3">
        {product.category && (
          <Link to={`/category/${product.category.slug}`} className="sf-eyebrow transition-colors hover:text-accent-ink">
            {product.category.name}
          </Link>
        )}
        <h1 className="text-2xl leading-tight sm:text-[2rem]">{product.name}</h1>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {product.rating.count > 0 ? (
            <button type="button" onClick={onJumpToReviews} className="inline-flex items-center gap-2 transition-opacity hover:opacity-80">
              <Stars value={product.rating.average} size={16} />
              <span className="text-sm font-semibold underline-offset-4 hover:underline">
                {product.rating.average.toFixed(1)} · {product.rating.count} {product.rating.count === 1 ? 'review' : 'reviews'}
              </span>
            </button>
          ) : (
            <button type="button" onClick={onJumpToReviews} className="text-sm font-semibold text-ink-soft underline-offset-4 hover:underline">
              Be the first to review
            </button>
          )}
          <StockPill inStock={inStock} stockLeft={stockLeft} />
        </div>
      </header>

      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className={cn('text-3xl font-extrabold tracking-tight sm:text-4xl', product.flashActive ? 'text-danger' : 'text-accent-ink')}>
            {priceInfo.range ? `${money(priceInfo.range[0])} – ${money(priceInfo.range[1])}` : money(priceInfo.price)}
          </span>
          {priceInfo.compare && <s className="text-lg text-ink-faint">{money(priceInfo.compare)}</s>}
          {showSave && <span className="sf-badge">Save {product.discountPercent}%</span>}
        </div>

        {product.flashActive && product.flashEndsAt && (
          <div className="inline-flex flex-wrap items-center gap-3 rounded-control border border-danger/30 bg-danger/10 px-3.5 py-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold text-danger">
              <Zap className="size-4 fill-current" aria-hidden="true" />
              Flash deal ends in
            </span>
            <Countdown endsAt={product.flashEndsAt} />
          </div>
        )}
      </div>

      {product.shortDescription && <p className="leading-relaxed text-ink-soft">{product.shortDescription}</p>}

      {variants.length > 0 && (
        <VariantPicker variants={variants} selectedId={variantId} onSelect={selectVariant} basePrice={product.price} error={error} />
      )}
      {variants.length === 0 && error && (
        <p className="text-sm font-semibold text-danger" role="alert">
          {error}
        </p>
      )}
      {variant?.sku && <p className="text-xs text-ink-faint">SKU: {variant.sku}</p>}

      <div ref={actionsRef} className="flex flex-wrap items-stretch gap-3">
        <div className="sf-qty" role="group" aria-label="Quantity">
          <button type="button" onClick={() => setQty(qty - 1)} disabled={qty <= 1} aria-label="Decrease quantity">
            <Minus className="size-4" aria-hidden="true" />
          </button>
          <input
            type="text"
            inputMode="numeric"
            value={qty}
            onChange={(event) => setQty(event.target.value)}
            aria-label="Quantity"
          />
          <button type="button" onClick={() => setQty(qty + 1)} disabled={qty >= maxQty} aria-label="Increase quantity">
            <Plus className="size-4" aria-hidden="true" />
          </button>
        </div>

        <button type="button" onClick={onAdd} disabled={!inStock} className="sf-btn sf-btn--ghost sf-btn--lg min-w-[9rem] flex-1">
          <ShoppingBag className="size-4" aria-hidden="true" />
          Add to cart
        </button>
        <button type="button" onClick={onBuy} disabled={!inStock} className="sf-btn sf-btn--primary sf-btn--lg min-w-[9rem] flex-1">
          {inStock ? 'Order now' : 'Sold out'}
        </button>
      </div>

      {(whatsapp || store.phone) && (
        <div className="flex flex-wrap gap-2.5">
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I'd like to know more about ${product.name}\n${typeof window !== 'undefined' ? window.location.href : ''}`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="sf-btn sf-btn--ghost sf-btn--sm"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              Ask on WhatsApp
            </a>
          )}
          {store.phone && (
            <a href={`tel:${store.phone}`} className="sf-btn sf-btn--ghost sf-btn--sm">
              <Phone className="size-4" aria-hidden="true" />
              Call {store.phone}
            </a>
          )}
        </div>
      )}

      <ul className="sf-panel divide-y divide-line text-sm">
        {delivery && (
          <li className="flex items-center gap-3 px-4 py-3">
            <Truck className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />
            {delivery}
          </li>
        )}
        {cod && (
          <li className="flex items-center gap-3 px-4 py-3">
            <Banknote className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />
            Cash on delivery available
          </li>
        )}
        <li className="flex items-center gap-3 px-4 py-3">
          <RotateCcw className="size-5 shrink-0 text-accent-ink" aria-hidden="true" />
          <Link to="/policies/return-policy" className="underline-offset-4 hover:underline">
            Read our return policy
          </Link>
        </li>
      </ul>

      {chrome.paymentMethods.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
          <span className="font-semibold">Pay with</span>
          {chrome.paymentMethods.map((method) => (
            <span key={method} className="rounded-pill border border-line-strong px-2.5 py-1 font-semibold text-ink-soft">
              {method}
            </span>
          ))}
        </div>
      )}

      {product.tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {product.tags.map((tag) => (
            <Link
              key={tag}
              to={`/shop?q=${encodeURIComponent(tag)}`}
              className="rounded-pill bg-sunken px-3 py-1 text-xs font-semibold text-ink-soft transition-colors hover:text-accent-ink"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}

      <div className="flex items-center gap-2 border-t border-line pt-5 text-sm">
        <span className="font-semibold text-ink-soft">Share</span>
        <button type="button" onClick={copyLink} className="sf-icon-btn" aria-label="Copy link">
          <Link2 className="size-4" aria-hidden="true" />
        </button>
        {typeof navigator !== 'undefined' && navigator.share && (
          <button type="button" onClick={share} className="sf-icon-btn" aria-label="Share">
            <Share2 className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}