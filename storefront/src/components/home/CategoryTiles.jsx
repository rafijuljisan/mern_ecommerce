import { Link } from 'react-router-dom';
import Reveal from '@/components/ui/Reveal';
import SectionHeader from '@/components/ui/SectionHeader';
import useCategories from '@/hooks/useCategories';

/** Top-level categories as image tiles: a snapping rail on phones, a grid on larger screens. */
export default function CategoryTiles() {
  const { tree, isLoading } = useCategories();
  const categories = tree.slice(0, 8);

  if (!isLoading && categories.length === 0) return null;

  return (
    <section className="sf-container sf-section">
      <Reveal>
        <SectionHeader eyebrow="Browse" title="Shop by category" href="/shop" />
      </Reveal>

      <div className="sf-tiles sf-noscrollbar">
        {isLoading
          ? Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="sf-tile" aria-hidden="true">
                <span className="sf-tile__img animate-pulse" />
                <span className="mx-auto h-3 w-16 animate-pulse rounded bg-sunken" />
              </div>
            ))
          : categories.map((category, index) => (
              <Reveal key={category.id} delay={index * 50} className="sf-tile-wrap">
                <Link to={`/category/${category.slug}`} className="sf-tile group">
                  <span className="sf-tile__img">
                    {category.image ? (
                      <img src={category.image.medium} alt="" loading="lazy" decoding="async" width="240" height="240" />
                    ) : (
                      <em aria-hidden="true">{category.name.slice(0, 1).toUpperCase()}</em>
                    )}
                  </span>
                  <span className="sf-tile__name">{category.name}</span>
                </Link>
              </Reveal>
            ))}
      </div>
    </section>
  );
}