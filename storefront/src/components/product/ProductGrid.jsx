import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard';
import Reveal from '@/components/ui/Reveal';

const COLUMNS = {
  // full width (home, flash sale): 2 / 3 / 5
  wide: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-5',
  // next to the filter sidebar (shop, category): 2 / 3 / 4
  shop: 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4',
};

/** Responsive product grid with staggered reveal and skeletons while loading. */
export default function ProductGrid({ products, loading = false, skeletons = 5, priorityCount = 0, columns = 'wide' }) {
  return (
    <div className={`grid gap-1.5 sm:gap-2 lg:gap-2.5 ${COLUMNS[columns]}`}>
      {loading
        ? Array.from({ length: skeletons }, (_, index) => <ProductCardSkeleton key={index} />)
        : products.map((product, index) => (
            <Reveal key={product.id} delay={(index % 5) * 60} className="flex">
              <ProductCard product={product} priority={index < priorityCount} className="w-full" />
            </Reveal>
          ))}
    </div>
  );
}