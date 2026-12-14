import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { productKey } from '@/api/catalog';
import Countdown from '@/components/ui/Countdown';
import Stars from '@/components/ui/Stars';
import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';

/** Text for the badge on the main image, or null. */
export function discountBadge(product) {
  if (product.flashActive) return product.discountPercent > 0 ? `⚡ −${product.discountPercent}%` : '⚡ Flash';
  return product.discountPercent > 0 ? `−${product.discountPercent}%` : null;
}

export function RatingLink({ ctx }) {
  const { product, openReviews } = ctx;
  const { average, count } = product.rating;

  if (!count) {
    return (
      <button type="button" className="pdp-rating" onClick={openReviews}>
        Be the first to review
      </button>
    );
  }

  return (
    <button type="button" className="pdp-rating" onClick={openReviews} aria-label={`${average.toFixed(1)} out of 5, ${count} reviews. Show reviews`}>
      <Stars value={average} />
      <strong>{average.toFixed(1)}</strong>
      <span>
        ({count} {count === 1 ? 'review' : 'reviews'})
      </span>
    </button>
  );
}

/** Category eyebrow, product name and the rating link. */
export function Headline({ ctx, className }) {
  const { product } = ctx;

  return (
    <div className={cn('pdp-headline', className)}>
      {product.category && (
        <Link to={`/category/${product.category.slug}`} className="sf-eyebrow pdp-headline__cat">
          {product.category.name}
        </Link>
      )}
      <h1 className="pdp-title">{product.name}</h1>
      <RatingLink ctx={ctx} />
    </div>
  );
}

export function PriceBlock({ ctx, className }) {
  const { product, selection } = ctx;
  const { unitPrice, range, showRange, comparePrice, discountPercent } = selection;
  const money = useMoney();

  return (
    <div className={cn('pdp-price', className)}>
      <span className={cn('pdp-price__now', product.flashActive && 'is-flash')}>
        {showRange ? `${money(range.min)} – ${money(range.max)}` : money(unitPrice)}
      </span>
      {!showRange && comparePrice && <s className="pdp-price__was">{money(comparePrice)}</s>}
      {!showRange && comparePrice && discountPercent > 0 && (
        <span className={cn('pdp-off sf-badge', product.flashActive ? 'pdp-off--flash' : 'pdp-off--save')}>
          {product.flashActive ? `⚡ −${discountPercent}%` : `Save ${discountPercent}%`}
        </span>
      )}
    </div>
  );
}

/** Featured / discount / stock chips stacked on the top right of the main image. */
export function ImageBadges({ product, selection }) {
  const { isOut, lowStock, stockLeft } = selection;

  return (
    <>
      {product.isFeatured && <span className="pdp-ibadge pdp-ibadge--featured">★ Featured</span>}
      {product.discountPercent > 0 && (
        <span className="pdp-ibadge pdp-ibadge--off">
          {product.flashActive ? '⚡ ' : ''}−{product.discountPercent}%
        </span>
      )}
      {isOut ? (
        <span className="pdp-ibadge pdp-ibadge--out">Sold out</span>
      ) : lowStock ? (
        <span className="pdp-ibadge pdp-ibadge--low">Only {stockLeft} left</span>
      ) : (
        <span className="pdp-ibadge pdp-ibadge--in">In stock</span>
      )}
    </>
  );
}

export function StockPill({ ctx }) {
  const { isOut, lowStock, stockLeft } = ctx.selection;

  if (isOut) return <span className="pdp-stock pdp-stock--out">Out of stock</span>;
  if (lowStock) return <span className="pdp-stock pdp-stock--low">Only {stockLeft} left</span>;
  return <span className="pdp-stock pdp-stock--in">In stock</span>;
}

export function ShortText({ product }) {
  if (!product.shortDescription) return null;
  return <p className="pdp-short">{product.shortDescription}</p>;
}

/** Countdown while a flash sale is live. When it ends the product is reloaded, so the price corrects itself. */
export function FlashBanner({ product }) {
  const client = useQueryClient();
  const refresh = useCallback(() => client.invalidateQueries({ queryKey: productKey(product.slug) }), [client, product.slug]);

  if (!product.flashActive || !product.flashEndsAt) return null;

  return (
    <div className="pdp-flash">
      <span className="pdp-flash__label">
        <Zap className="size-4" aria-hidden="true" />
        Flash sale ends in
      </span>
      <Countdown endsAt={product.flashEndsAt} onEnd={refresh} />
    </div>
  );
}
