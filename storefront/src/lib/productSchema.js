/** schema.org Product + BreadcrumbList for a product page payload. `url` is the canonical page URL. */
export default function buildProductSchema(product, url) {
  const origin = window.location.origin;
  const images = (product.images ?? []).map((image) => image.urls?.large).filter(Boolean);

  const crumbs = [
    { name: 'Home', url: `${origin}/` },
    ...(product.category ? [{ name: product.category.name, url: `${origin}/category/${product.category.slug}` }] : []),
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
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'BDT',
        price: product.price,
        itemCondition: 'https://schema.org/NewCondition',
        availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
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
