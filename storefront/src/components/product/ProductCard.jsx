import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowRight, Star, Zap } from 'lucide-react';
import { fetchProduct, productKey } from '@/api/catalog';
import Stars from '@/components/ui/Stars';
import useMoney from '@/hooks/useMoney';
import { cn } from '@/lib/utils';

function Badge({ product }) {
  if (product.flashActive) {
    return (
      <span className="sf-badge sf-badge--hot">
        <Zap className="size-3" aria-hidden="true" />
        {product.discountPercent > 0 ? `${product.discountPercent}% off` : 'Flash'}
      </span>
    );
  }
  if (product.discountPercent > 0) return <span className="sf-badge">−{product.discountPercent}%</span>;
  if (product.isFeatured) {
    return (
      <span className="sf-badge sf-badge--soft">
        <Star className="size-3 fill-current" aria-hidden="true" />
        Featured
      </span>
    );
  }
  return null;
}

/**
 * Storefront product card. `product` is a card payload from GET /api/products.
 * Cart quick-add is wired in with the cart step; until then the button opens the product page.
 */
export default function ProductCard({ product, priority = false, className }) {
  const money = useMoney();
  const href = `/shop/${product.slug}`;
  const { image, hoverImage } = product;
  // The second image is only requested once a mouse first enters the card: no extra downloads on touch devices or for cards never hovered.
  const [armed, setArmed] = useState(false);
  const [hoverReady, setHoverReady] = useState(false);
  const client = useQueryClient();
  const arm = (event) => {
    if (event.pointerType === 'mouse') setArmed(true);
  };

  // Start loading the product page as soon as the card is hovered or touched, so the click opens it instantly.
  const prefetch = () =>
    client.prefetchQuery({ queryKey: productKey(product.slug), queryFn: () => fetchProduct(product.slug), staleTime: 60_000 });

  return (
    <article
      className={cn('sf-card group', !product.inStock && 'is-out', className)}
      onPointerEnter={(event) => {
        arm(event);
        prefetch();
      }}
      onPointerDown={prefetch}
    >
      <Link to={href} className="sf-card__media" tabIndex={-1} aria-hidden="true">
        {image ? (
          <img
            src={image.medium}
            srcSet={`${image.thumb} 300w, ${image.medium} 800w`}
            sizes="(min-width:1280px) 20vw, (min-width:768px) 33vw, 50vw"
            alt={product.imageAlt || product.name}
            width="400"
            height="400"
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : undefined}
            decoding="async"
          />
        ) : (
          <span className="sf-card__ph" aria-hidden="true">
            {product.name.slice(0, 1).toUpperCase()}
          </span>
        )}

        {image && hoverImage && armed && (
          <img
            className={cn('sf-card__hover', hoverReady && 'is-ready')}
            src={hoverImage.medium}
            srcSet={`${hoverImage.thumb} 300w, ${hoverImage.medium} 800w`}
            sizes="(min-width:1280px) 20vw, (min-width:768px) 33vw, 50vw"
            alt=""
            width="400"
            height="400"
            decoding="async"
            aria-hidden="true"
            onLoad={() => setHoverReady(true)}
          />
        )}

        <span className="sf-card__badge">
          <Badge product={product} />
        </span>
        {!product.inStock && <span className="sf-card__sold">Sold out</span>}
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-2.5 sm:p-3">
        <Link to={href} className="sf-card__name">
          {product.name}
        </Link>

        {product.rating?.count > 0 && <Stars value={product.rating.average} count={product.rating.count} />}

        <div className="mt-auto flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pt-0.5">
          <span className={cn('text-base font-extrabold sm:text-lg', product.flashActive ? 'text-danger' : 'text-accent-ink')}>
            {money(product.price)}
          </span>
          {product.comparePrice && <s className="text-xs text-ink-faint sm:text-sm">{money(product.comparePrice)}</s>}
        </div>

        {product.inStock ? (
          <Link to={href} className="sf-btn sf-btn--primary sf-btn--sm sf-btn--block">
            Order now
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        ) : (
          <span className="sf-btn sf-btn--sm sf-btn--block sf-btn--off" aria-disabled="true">
            Sold out
          </span>
        )}
      </div>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="sf-card" aria-hidden="true">
      <div className="aspect-square animate-pulse bg-sunken" />
      <div className="space-y-2 p-2.5 sm:p-3">
        <div className="h-3.5 w-4/5 animate-pulse rounded bg-sunken" />
        <div className="h-3.5 w-2/5 animate-pulse rounded bg-sunken" />
        <div className="h-9 animate-pulse rounded-[var(--sf-card-ctl)] bg-sunken" />
      </div>
    </div>
  );
}