import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Compass } from 'lucide-react';
import ShopListing from '@/components/shop/ShopListing';
import EmptyState from '@/components/ui/EmptyState';
import useCategories from '@/hooks/useCategories';
import useSeo from '@/hooks/useSeo';

/** /shop (all products) and /category/:slug (a category and everything below it). Filters live in the URL. */
export default function ShopPage() {
  const { slug } = useParams();
  const { tree, flat, isLoading } = useCategories();

  const category = useMemo(() => (slug ? flat.find((item) => item.slug === slug) ?? null : null), [flat, slug]);
  const parent = category?.parentId ? flat.find((item) => item.id === category.parentId) ?? null : null;

  const title = category ? category.name : 'All products';
  const notFound = Boolean(slug) && !category && !isLoading;

  let seoTitle;
  if (notFound) seoTitle = 'Category not found';
  else if (category) seoTitle = category.metaTitle || category.name;
  else if (!slug) seoTitle = title;

  useSeo({
    title: seoTitle,
    description: category?.metaDescription || undefined,
    image: category?.ogImage?.large ?? category?.image?.large ?? undefined,
    noindex: notFound,
  });

  const chips = useMemo(() => {
    const link = (item, active) => ({ label: item.name, to: `/category/${item.slug}`, active });

    if (!category) {
      return [{ label: 'All', to: '/shop', active: !slug }, ...tree.map((item) => link(item, false))];
    }
    if (category.children?.length) {
      return [link({ ...category, name: `All ${category.name}` }, true), ...category.children.map((item) => link(item, false))];
    }
    if (parent) {
      return [link({ ...parent, name: `All ${parent.name}` }, false), ...parent.children.map((item) => link(item, item.id === category.id))];
    }
    return [];
  }, [category, parent, slug, tree]);

  if (notFound) {
    return (
      <div className="sf-container py-16">
        <EmptyState icon={Compass} title="Category not found" text="This category may have been moved or removed.">
          <Link to="/shop" className="sf-btn sf-btn--primary">
            Browse all products
          </Link>
        </EmptyState>
      </div>
    );
  }

  const crumbs = [
    { label: 'Home', to: '/' },
    { label: 'Shop', to: category ? '/shop' : undefined },
    ...(parent ? [{ label: parent.name, to: `/category/${parent.slug}` }] : []),
    ...(category ? [{ label: category.name }] : []),
  ];

  return (
    <ShopListing
      // A different category is a different listing: start with fresh filter UI state.
      key={slug ?? 'all'}
      title={title}
      eyebrow={category ? 'Category' : 'Shop'}
      intro={category?.metaDescription ?? undefined}
      crumbs={crumbs}
      chips={chips}
      fixedParams={slug ? { category: slug } : {}}
    />
  );
}