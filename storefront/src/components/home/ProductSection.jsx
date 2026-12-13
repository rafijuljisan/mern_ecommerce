import ProductGrid from '@/components/product/ProductGrid';
import Reveal from '@/components/ui/Reveal';
import SectionHeader from '@/components/ui/SectionHeader';
import useProducts from '@/hooks/useProducts';

/** A titled product grid backed by one query. Hides itself when there is nothing to show. */
export default function ProductSection({ eyebrow, title, href = '/shop', params, priorityCount = 0 }) {
  const { data, isLoading, isError } = useProducts(params);
  const products = data?.items ?? [];

  if (isError || (!isLoading && products.length === 0)) return null;

  return (
    <section className="sf-container sf-section">
      <Reveal>
        <SectionHeader eyebrow={eyebrow} title={title} href={href} />
      </Reveal>
      <ProductGrid products={products} loading={isLoading} priorityCount={priorityCount} />
    </section>
  );
}