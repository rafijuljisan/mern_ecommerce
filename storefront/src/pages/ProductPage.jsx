import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Compass, RefreshCw } from 'lucide-react';
import { fetchProduct } from '@/api/catalog';
import BuyBox from '@/components/product/BuyBox';
import ProductGallery from '@/components/product/ProductGallery';
import ProductGrid from '@/components/product/ProductGrid';
import ProductTabs from '@/components/product/ProductTabs';
import StickyBuyBar from '@/components/product/StickyBuyBar';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import EmptyState from '@/components/ui/EmptyState';
import SectionHeader from '@/components/ui/SectionHeader';
import useProductSelection from '@/hooks/useProductSelection';
import useSeo from '@/hooks/useSeo';

function ProductSkeleton() {
  return (
    <div className="sf-container pb-8 pt-8" aria-hidden="true">
      <div className="sf-pd">
        <div className="aspect-square animate-pulse rounded-card bg-sunken" />
        <div className="space-y-5">
          <div className="h-4 w-24 animate-pulse rounded bg-sunken" />
          <div className="h-9 w-4/5 animate-pulse rounded bg-sunken" />
          <div className="h-10 w-40 animate-pulse rounded bg-sunken" />
          <div className="h-24 animate-pulse rounded bg-sunken" />
          <div className="h-14 animate-pulse rounded bg-sunken" />
        </div>
      </div>
    </div>
  );
}

function buildJsonLd(product, url) {
  const images = (product.images ?? []).map((image) => image.urls?.large).filter(Boolean);
  const offers = {
    '@type': 'Offer',
    url,
    priceCurrency: 'BDT',
    price: product.price,
    itemCondition: 'https://schema.org/NewCondition',
    availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
  };

  const crumbs = [
    { name: 'Home', url: `${window.location.origin}/` },
    ...(product.category ? [{ name: product.category.name, url: `${window.location.origin}/category/${product.category.slug}` }] : []),
    { name: product.name, url },
  ];

  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: product.seo?.description || product.shortDescription || undefined,
      image: images.length ? images : undefined,
      sku: product.variants?.[0]?.sku || undefined,
      category: product.category?.name,
      offers,
      ...(product.rating.count > 0 && {
        aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating.average, reviewCount: product.rating.count },
      }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, index) => ({ '@type': 'ListItem', position: index + 1, name: crumb.name, item: crumb.url })),
    },
  ];
}

function ProductView({ product }) {
  const { hash, pathname } = useLocation();
  const selection = useProductSelection(product);
  const [tab, setTab] = useState(hash === '#reviews' ? 'reviews' : 'description');
  const actionsRef = useRef(null);

  const jsonLd = useMemo(() => buildJsonLd(product, `${window.location.origin}${pathname}`), [product, pathname]);

  useSeo({
    title: product.seo?.title || product.name,
    description: product.seo?.description ?? undefined,
    image: product.seo?.ogImage?.large ?? product.image?.large,
    type: 'product',
    jsonLd,
  });

  const jumpToReviews = useCallback(() => {
    setTab('reviews');
    requestAnimationFrame(() => document.getElementById('product-tabs')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }, []);

  const crumbs = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: '/shop' },
    ...(product.category ? [{ label: product.category.name, to: `/category/${product.category.slug}` }] : []),
    { label: product.name },
  ];

  const variantImage = selection.variant?.image ?? null;

  return (
    <>
      <div className="sf-container pb-8 pt-5 sm:pt-8">
        <Breadcrumbs items={crumbs} />

        <div className="sf-pd">
          <div className="sf-pd__gallery">
            <ProductGallery product={product} variantImage={variantImage} />
          </div>
          <BuyBox product={product} selection={selection} actionsRef={actionsRef} onJumpToReviews={jumpToReviews} />
        </div>

        <div className="mt-12 sm:mt-16">
          <ProductTabs product={product} tab={tab} onTab={setTab} />
        </div>

        {product.related.length > 0 && (
          <section className="mt-14 sm:mt-20">
            <SectionHeader
              eyebrow="More to explore"
              title="You may also like"
              href={product.category ? `/category/${product.category.slug}` : '/shop'}
            />
            <ProductGrid products={product.related} />
          </section>
        )}
      </div>

      <StickyBuyBar product={product} selection={selection} watchRef={actionsRef} />
    </>
  );
}

/** /shop/:slug */
export default function ProductPage() {
  const { slug } = useParams();

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => fetchProduct(slug),
    staleTime: 60_000,
    retry: (count, failure) => failure?.response?.status !== 404 && count < 1,
  });

  useSeo(isError ? { title: error?.response?.status === 404 ? 'Product not found' : 'Something went wrong', noindex: true } : {});

  if (isLoading) return <ProductSkeleton />;

  if (isError) {
    const missing = error?.response?.status === 404;
    return (
      <div className="sf-container py-16">
        <EmptyState
          icon={missing ? Compass : RefreshCw}
          title={missing ? 'Product not found' : 'Could not load this product'}
          text={missing ? 'It may have been removed or is no longer available.' : 'Please check your connection and try again.'}
        >
          {missing ? (
            <Link to="/shop" className="sf-btn sf-btn--primary">
              Browse all products
            </Link>
          ) : (
            <button type="button" onClick={() => refetch()} className="sf-btn sf-btn--primary">
              Try again
            </button>
          )}
        </EmptyState>
      </div>
    );
  }

  // key: switching between products starts with a fresh selection, quantity and tab.
  return <ProductView key={data.id} product={data} />;
}