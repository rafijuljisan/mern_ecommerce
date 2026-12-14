import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import Breadcrumbs from '@/components/ui/Breadcrumbs';
import EmptyState from '@/components/ui/EmptyState';
import useCategories from '@/hooks/useCategories';
import useSeo from '@/hooks/useSeo';

const CRUMBS = [{ label: 'Home', to: '/' }, { label: 'Categories' }];

function CategoryCard({ category }) {
  const children = category.children ?? [];

  return (
    <article className="sf-panel flex flex-col overflow-hidden">
      <Link to={`/category/${category.slug}`} className="group block" aria-label={`Shop ${category.name}`}>
        <span className="block aspect-square overflow-hidden bg-sunken">
          {category.image ? (
            <img
              src={category.image.medium}
              alt=""
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex size-full items-center justify-center text-5xl font-semibold text-ink-faint"
            >
              {category.name.slice(0, 1).toUpperCase()}
            </span>
          )}
        </span>
        <span className="block px-4 pt-4 text-lg font-semibold text-ink group-hover:text-accent">{category.name}</span>
      </Link>

      <div className="flex-1 px-4 pb-4 pt-2">
        {children.length > 0 ? (
          <ul className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
            {children.map((child) => (
              <li key={child.id}>
                <Link to={`/category/${child.slug}`} className="text-ink-soft hover:text-accent">
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Link to={`/category/${category.slug}`} className="text-sm text-ink-soft hover:text-accent">
            Shop now
          </Link>
        )}
      </div>
    </article>
  );
}

function CardSkeleton() {
  return (
    <div className="sf-panel overflow-hidden" aria-hidden="true">
      <div className="aspect-square animate-pulse bg-sunken" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-2/3 animate-pulse rounded bg-sunken" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-sunken" />
      </div>
    </div>
  );
}

/** /category: every top-level category as a card, with its sub-categories listed underneath. */
export default function CategoriesPage() {
  const { tree, isLoading } = useCategories();

  useSeo({
    title: 'All categories',
    description: 'Browse every product category in our store.',
  });

  return (
    <div className="sf-container pb-10 pt-5 sm:pt-8">
      <Breadcrumbs items={CRUMBS} />

      <header className="mb-6 max-w-2xl sm:mb-8">
        <p className="sf-eyebrow mb-1.5">Browse</p>
        <h1 className="text-3xl sm:text-4xl">All categories</h1>
        <p className="mt-2 text-ink-soft">Pick a category to see everything in it, including its sub-categories.</p>
      </header>

      {isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      ) : tree.length === 0 ? (
        <EmptyState icon={Compass} title="No categories yet" text="Please check back soon.">
          <Link to="/shop" className="sf-btn sf-btn--primary">
            Browse all products
          </Link>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
          {tree.map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      )}
    </div>
  );
}