import { imageUrls } from '../../services/imageService.js';
import { cartUnitPrice, effectivePrice, isFlashActive, isInStock, stockState } from './pricing.js';

const bySort = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
const str = (v) => (v == null ? null : String(v));

function presentImages(images = []) {
  return [...images].sort(bySort).map((i) => ({
    file: i.file,
    alt: i.alt || '',
    sortOrder: i.sortOrder ?? 0,
    isPrimary: Boolean(i.isPrimary),
    urls: imageUrls(i.file),
  }));
}

const primaryOf = (images) => images.find((i) => i.isPrimary) ?? images[0] ?? null;

function priceBlock(p, now) {
  const price = effectivePrice(p, now);
  const onSale = price < p.basePrice;
  const flashActive = isFlashActive(p, now);
  return {
    price,
    comparePrice: onSale ? p.basePrice : null,
    discountPercent: onSale && p.basePrice > 0 ? Math.round((1 - price / p.basePrice) * 100) : 0,
    flashActive,
    flashEndsAt: flashActive ? p.flash.endsAt ?? null : null,
  };
}

function categoryInfo(c) {
  if (c && typeof c === 'object' && c.name) return { id: String(c._id), name: c.name, slug: c.slug };
  return null;
}

/** Compact product for listings (home, shop, related). */
export function presentCard(p, now = new Date()) {
  const images = presentImages(p.images);
  const primary = primaryOf(images);
  // Second image for the hover swap: the first image after the primary, in the admin's sort order
  const hover = images.find((i) => i !== primary && i.urls) ?? null;
  return {
    id: String(p._id),
    contentId: String(p.numericId ?? p._id),
    name: p.name,
    slug: p.slug,
    ...priceBlock(p, now),
    isFreeShipping: Boolean(p.isFreeShipping),
    isFeatured: Boolean(p.isFeatured),
    inStock: isInStock(p),
    hasVariants: (p.variants?.length ?? 0) > 0,
    rating: { average: p.rating?.average ?? 0, count: p.rating?.count ?? 0 },
    image: primary?.urls ?? null,
    imageAlt: primary?.alt || p.name,
    hoverImage: hover?.urls ?? null,
  };
}

/** Full product page payload for the storefront. */
export function presentDetail(p, related = [], now = new Date()) {
  const images = presentImages(p.images);
  return {
    ...presentCard(p, now),
    category: categoryInfo(p.category),
    tags: p.tags ?? [],
    shortDescription: p.shortDescription ?? null,
    description: p.description ?? null,
    weightGrams: p.weightGrams ?? null,
    trackStock: Boolean(p.trackStock),
    stockQuantity: p.trackStock ? p.stockQuantity : null,
    images,
    attributes: [...(p.attributes ?? [])].sort(bySort).map((a) => ({ key: a.key, value: a.value })),
    variants: [...(p.variants ?? [])].sort(bySort).map((v) => ({
      id: String(v._id),
      sku: v.sku,
      title: v.title ?? null,
      attributeName: v.attributeName,
      attributeValue: v.attributeValue,
      price: cartUnitPrice(p, v, now), // exactly what checkout will charge
      inStock: !v.trackStock || v.stockQuantity > 0,
      stockQuantity: v.trackStock ? v.stockQuantity : null,
      image: imageUrls(v.imageFile),
    })),
    faqs: [...(p.faqs ?? [])].sort(bySort).map((f) => ({ question: f.question, answer: f.answer })),
    seo: {
      title: p.metaTitle || p.name,
      description: p.metaDescription || p.shortDescription || null,
      keywords: p.metaKeywords ?? null,
      ogImage: imageUrls(p.ogImage) ?? primaryOf(images)?.urls ?? null,
    },
    related: related.map((r) => presentCard(r, now)),
  };
}

/** One row of the admin products table. */
export function presentAdminRow(p) {
  const primary = primaryOf(presentImages(p.images));
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    category: categoryInfo(p.category),
    basePrice: p.basePrice,
    discountPrice: p.discountPrice ?? null,
    price: effectivePrice(p),
    flashActive: isFlashActive(p),
    stockQuantity: p.stockQuantity,
    stockState: stockState(p),
    variantsCount: p.variants?.length ?? 0,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    status: p.status,
    image: primary?.urls?.thumb ?? null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

/** Everything the admin product form needs to edit a product. */
export function presentAdminFull(p) {
  const categoryId = str(p.category?._id ?? p.category);
  return {
    id: String(p._id),
    name: p.name,
    slug: p.slug,
    categoryId,
    category: categoryInfo(p.category),
    extraCategoryIds: (p.categories ?? []).map((c) => String(c._id ?? c)),
    tags: p.tags ?? [],
    basePrice: p.basePrice,
    discountPrice: p.discountPrice ?? null,
    flash: {
      enabled: Boolean(p.flash?.enabled),
      price: p.flash?.price ?? null,
      startsAt: p.flash?.startsAt ?? null,
      endsAt: p.flash?.endsAt ?? null,
    },
    isFreeShipping: p.isFreeShipping,
    weightGrams: p.weightGrams ?? null,
    shortDescription: p.shortDescription ?? null,
    description: p.description ?? null,
    metaTitle: p.metaTitle ?? null,
    metaDescription: p.metaDescription ?? null,
    metaKeywords: p.metaKeywords ?? null,
    ogImage: p.ogImage ?? null,
    ogImageUrls: imageUrls(p.ogImage),
    isActive: p.isActive,
    hasLandingPage: p.hasLandingPage,
    status: p.status,
    isFeatured: p.isFeatured,
    stockQuantity: p.stockQuantity,
    lowStockThreshold: p.lowStockThreshold,
    trackStock: p.trackStock,
    sortOrder: p.sortOrder,
    attributes: [...(p.attributes ?? [])].sort(bySort),
    variants: [...(p.variants ?? [])].sort(bySort).map((v) => ({
      id: String(v._id),
      sku: v.sku,
      title: v.title ?? null,
      attributeName: v.attributeName,
      attributeValue: v.attributeValue,
      priceAdjustment: v.priceAdjustment,
      priceOverride: v.priceOverride ?? null,
      stockQuantity: v.stockQuantity,
      trackStock: v.trackStock,
      sortOrder: v.sortOrder,
      imageFile: v.imageFile ?? null,
      imageUrls: imageUrls(v.imageFile),
    })),
    images: presentImages(p.images),
    faqs: [...(p.faqs ?? [])].sort(bySort).map((f) => ({
      question: f.question,
      answer: f.answer,
      sortOrder: f.sortOrder ?? 0,
      libraryId: str(f.libraryId),
    })),
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}
