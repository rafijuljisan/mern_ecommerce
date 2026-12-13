import ProductCard, { ProductCardSkeleton } from '@/components/product/ProductCard';
import Reveal from '@/components/ui/Reveal';

/** Responsive product grid with staggered reveal and skeletons while loading. */
export default function ProductGrid({ products, loading = false, skeletons = 5, priorityCount = 0 }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:gap-5 xl:grid-cols-5">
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