import ProductGrid from '@/components/product/ProductGrid';
import SectionHeader from '@/components/ui/SectionHeader';

/** Other products from the same category (the server picks up to 8). */
export default function RelatedProducts({ product }) {
  if (!product.related?.length) return null;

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
