import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { PackageSearch, RefreshCw } from 'lucide-react';
import CaravanLayout from '@/components/pdp/layouts/CaravanLayout';
import ClassicLayout from '@/components/pdp/layouts/ClassicLayout';
import GlassLayout from '@/components/pdp/layouts/GlassLayout';
import EmptyState from '@/components/ui/EmptyState';
import useProduct from '@/hooks/useProduct';
import useSeo from '@/hooks/useSeo';
import usePurchase from '@/hooks/usePurchase';
import useSettings from '@/hooks/useSettings';
import useVariantSelection from '@/hooks/useVariantSelection';
import { trackEvent } from '@/lib/pixels';
import buildProductSchema from '@/lib/productSchema';

// The look is picked in the admin (Settings > store theme) and arrives as look.skin.
const LAYOUTS = { classic: ClassicLayout, glass: GlassLayout, caravan: CaravanLayout };

function scrollToId(id, block = 'start') {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block });
}

function ProductDetailSkeleton() {
  return (
    <div className="sf-container py-8" aria-busy="true" aria-label="Loading product">
      <div className="mb-5 h-4 w-56 animate-pulse rounded bg-sunken" />
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <div className="aspect-square animate-pulse rounded-card bg-sunken" />
        <div className="space-y-4">
          <div className="h-3 w-24 animate-pulse rounded bg-sunken" />
          <div className="h-8 w-4/5 animate-pulse rounded bg-sunken" />
          <div className="h-8 w-1/3 animate-pulse rounded bg-sunken" />
          <div className="h-20 animate-pulse rounded bg-sunken" />
          <div className="h-14 animate-pulse rounded-control bg-sunken" />
        </div>
      </div>
    </div>
  );
}

/** Not found / failed to load. Kept out of search results. */
function ProductError({ missing, onRetry }) {
  useSeo({ title: missing ? 'Product not found' : 'Something went wrong', noindex: true });

  return (
    <div className="sf-container py-16">
      <EmptyState
        icon={missing ? PackageSearch : RefreshCw}
        title={missing ? 'Product not found' : 'Could not load this product'}
        text={missing ? 'It may have been removed or is no longer available.' : 'Please check your connection and try again.'}
      >
        {missing ? (
          <Link to="/shop" className="sf-btn sf-btn--primary">
            Browse all products
          </Link>
        ) : (
          <button type="button" className="sf-btn sf-btn--primary" onClick={onRetry}>
            Try again
          </button>
        )}
      </EmptyState>
    </div>
  );
}

function ProductView({ product }) {
  const { look } = useSettings();
  const { pathname } = useLocation();
  const selection = useVariantSelection(product);
  const [section, setSection] = useState(null);

  // One ViewContent per product page view (browser pixel + server copy with the same event id).
  useEffect(() => {
    trackEvent('ViewContent', {
      contentIds: [product.contentId ?? product.id],
      contentName: product.name,
      value: selection.unitPrice ?? 0,
      dedupeKey: `view:${product.id}`,
    });
    // Only when a different product opens, not on every variant or quantity change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product.id]);

  const purchase = usePurchase(product, selection, {
    // A refused click (no variant chosen, sold out) brings the problem into view.
    onInvalid: () => scrollToId('pdp-options', 'center'),
  });

  const jsonLd = useMemo(() => buildProductSchema(product, `${window.location.origin}${pathname}`), [product, pathname]);
  useSeo({
    title: product.seo?.title || product.name,
    description: product.seo?.description ?? undefined,
    image: product.seo?.ogImage?.large ?? product.image?.large,
    type: 'product',
    jsonLd,
  });

  const { select } = selection;
  const { clearError } = purchase;

  const selectVariant = useCallback(
    (id) => {
      select(id);
      clearError();
    },
    [select, clearError]
  );

  const openReviews = useCallback(() => {
    setSection('reviews');
    scrollToId('pdp-sections');
  }, []);

  const crumbs = useMemo(
    () => [
      { label: 'Home', to: '/' },
      { label: 'Shop', to: '/shop' },
      ...(product.category ? [{ label: product.category.name, to: `/category/${product.category.slug}` }] : []),
      { label: product.name },
    ],
    [product.category, product.name]
  );

  const Layout = LAYOUTS[look.skin] ?? ClassicLayout;
  const ctx = { product, selection, purchase, selectVariant, section, setSection, openReviews, crumbs };

  return <Layout ctx={ctx} />;
}

/** /shop/:slug. One data layer, three layouts (classic, glass, caravan) chosen by the store theme. */
export default function ProductDetailPage() {
  const { slug } = useParams();
  const { data: product, isLoading, isError, error, refetch } = useProduct(slug);

  if (isLoading) return <ProductDetailSkeleton />;

  if (isError) return <ProductError missing={error?.response?.status === 404} onRetry={refetch} />;

  // key: switching to another product (e.g. a related one) resets variant, quantity and open tab.
  return <ProductView key={product.id} product={product} />;
}
