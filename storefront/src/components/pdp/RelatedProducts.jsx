import ProductGrid from '@/components/product/ProductGrid';
import SectionHeader from '@/components/ui/SectionHeader';

/**
 * Other products from the same category (the server picks up to 8).
 * variant "classic": the Laravel heading and every related product, inside the page's own wrapper.
 */
export default function RelatedProducts({ product, variant = 'default' }) {
  if (!product.related?.length) return null;

  if (variant === 'classic') {
    return (
      <section className="pdp-related pdp-related--classic">
        <h2>You Might Also Like</h2>
        {product.category && <p>Similar products from {product.category.name}</p>}
        <ProductGrid products={product.related} />
      </section>
    );
  }

  return (
    <section className="pdp-related">
      <div className="sf-container">
        <SectionHeader
          eyebrow="You may also like"
          title="Related products"
          href={product.category ? `/category/${product.category.slug}` : '/shop'}
        />
        <ProductGrid products={product.related.slice(0, 5)} />
      </div>
    </section>
  );
}
