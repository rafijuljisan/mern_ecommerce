/**
 * Converts between the API's product shape and the form state, and validates the form.
 * Numbers live in the form as strings (what the inputs hold) and are converted on save.
 */

let counter = 0;
/** Stable client-side key for repeatable rows. */
export const uid = () => `r${(counter += 1)}`;

const text = (value) => (value == null ? '' : String(value));
const trimOrNull = (value) => {
  const trimmed = String(value ?? '').trim();
  return trimmed === '' ? null : trimmed;
};
const toNumber = (value) => {
  const trimmed = String(value ?? '').trim();
  return trimmed === '' ? null : Number(trimmed);
};

const pad = (n) => String(n).padStart(2, '0');

/** ISO string -> value for <input type="datetime-local"> (browser time zone). */
export function isoToLocalInput(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localInputToIso(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const blankVariant = (attributeName = '') => ({
  _k: uid(),
  id: null,
  sku: '',
  title: '',
  attributeName,
  attributeValue: '',
  priceAdjustment: '0',
  priceOverride: '',
  stockQuantity: '0',
  trackStock: true,
  imageFile: '',
});

export const emptyForm = () => ({
  name: '',
  slug: '',
  categoryId: '',
  extraCategoryIds: [],
  tags: [],
  basePrice: '',
  discountPrice: '',
  flashEnabled: false,
  flashPrice: '',
  flashStartsAt: '',
  flashEndsAt: '',
  isFreeShipping: false,
  weightGrams: '',
  shortDescription: '',
  description: '',
  metaTitle: '',
  metaDescription: '',
  metaKeywords: '',
  ogImage: '',
  isActive: true,
  hasLandingPage: false,
  status: 'published',
  isFeatured: false,
  stockQuantity: '0',
  lowStockThreshold: '5',
  trackStock: true,
  sortOrder: '0',
  attributes: [],
  variants: [],
  images: [],
  faqs: [],
});

/** API product (admin "full" shape) -> form state. */
export function toForm(p) {
  // The first image is the main image: bring the flagged primary to the front.
  const images = [...(p.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const primary = images.findIndex((image) => image.isPrimary);
  if (primary > 0) images.unshift(images.splice(primary, 1)[0]);

  return {
    name: text(p.name),
    slug: text(p.slug),
    categoryId: text(p.categoryId),
    extraCategoryIds: p.extraCategoryIds ?? [],
    tags: p.tags ?? [],
    basePrice: text(p.basePrice),
    discountPrice: text(p.discountPrice),
    flashEnabled: Boolean(p.flash?.enabled),
    flashPrice: text(p.flash?.price),
    flashStartsAt: isoToLocalInput(p.flash?.startsAt),
    flashEndsAt: isoToLocalInput(p.flash?.endsAt),
    isFreeShipping: Boolean(p.isFreeShipping),
    weightGrams: text(p.weightGrams),
    shortDescription: text(p.shortDescription),
    description: text(p.description),
    metaTitle: text(p.metaTitle),
    metaDescription: text(p.metaDescription),
    metaKeywords: text(p.metaKeywords),
    ogImage: text(p.ogImage),
    isActive: Boolean(p.isActive),
    hasLandingPage: Boolean(p.hasLandingPage),
    status: p.status ?? 'published',
    isFeatured: Boolean(p.isFeatured),
    stockQuantity: text(p.stockQuantity ?? 0),
    lowStockThreshold: text(p.lowStockThreshold ?? 5),
    trackStock: p.trackStock !== false,
    sortOrder: text(p.sortOrder ?? 0),
    attributes: (p.attributes ?? []).map((a) => ({ _k: uid(), key: text(a.key), value: text(a.value) })),
    variants: (p.variants ?? []).map((v) => ({
      _k: uid(),
      id: v.id,
      sku: text(v.sku),
      title: text(v.title),
      attributeName: text(v.attributeName),
      attributeValue: text(v.attributeValue),
      priceAdjustment: text(v.priceAdjustment ?? 0),
      priceOverride: text(v.priceOverride),
      stockQuantity: text(v.stockQuantity ?? 0),
      trackStock: v.trackStock !== false,
      imageFile: text(v.imageFile),
    })),
    images: images.map((image) => ({ _k: uid(), file: image.file, alt: text(image.alt) })),
    faqs: (p.faqs ?? []).map((f) => ({ _k: uid(), question: text(f.question), answer: text(f.answer), libraryId: f.libraryId ?? null })),
  };
}

/** Form state -> request body for POST / PUT /admin/products. */
export function toPayload(f) {
  const html = f.description.trim();

  const payload = {
    name: f.name.trim(),
    categoryId: f.categoryId,
    extraCategoryIds: f.extraCategoryIds.filter((id) => id !== f.categoryId),
    tags: f.tags,

    basePrice: toNumber(f.basePrice),
    discountPrice: toNumber(f.discountPrice),
    flash: {
      enabled: f.flashEnabled,
      price: toNumber(f.flashPrice),
      startsAt: localInputToIso(f.flashStartsAt),
      endsAt: localInputToIso(f.flashEndsAt),
    },

    isFreeShipping: f.isFreeShipping,
    weightGrams: toNumber(f.weightGrams),

    shortDescription: trimOrNull(f.shortDescription),
    description: html && html !== '<p></p>' ? html : null,
    metaTitle: trimOrNull(f.metaTitle),
    metaDescription: trimOrNull(f.metaDescription),
    metaKeywords: trimOrNull(f.metaKeywords),
    ogImage: f.ogImage || null,

    isActive: f.isActive,
    hasLandingPage: f.hasLandingPage,
    status: f.status,
    isFeatured: f.isFeatured,

    stockQuantity: toNumber(f.stockQuantity) ?? 0,
    lowStockThreshold: toNumber(f.lowStockThreshold) ?? 0,
    trackStock: f.trackStock,
    sortOrder: toNumber(f.sortOrder) ?? 0,

    attributes: f.attributes
      .filter((a) => a.key.trim() && a.value.trim())
      .map((a, index) => ({ key: a.key.trim(), value: a.value.trim(), sortOrder: index })),

    variants: f.variants.map((v, index) => ({
      ...(v.id ? { id: v.id } : {}),
      sku: v.sku.trim(),
      title: trimOrNull(v.title),
      attributeName: v.attributeName.trim(),
      attributeValue: v.attributeValue.trim(),
      priceAdjustment: toNumber(v.priceAdjustment) ?? 0,
      priceOverride: toNumber(v.priceOverride),
      stockQuantity: toNumber(v.stockQuantity) ?? 0,
      trackStock: v.trackStock,
      sortOrder: index,
      imageFile: v.imageFile || null,
    })),

    images: f.images.map((image, index) => ({ file: image.file, alt: image.alt.trim(), sortOrder: index, isPrimary: index === 0 })),

    faqs: f.faqs
      .filter((faq) => faq.question.trim() && faq.answer.trim())
      .map((faq, index) => ({ question: faq.question.trim(), answer: faq.answer.trim(), sortOrder: index, libraryId: faq.libraryId ?? null })),
  };

  // An empty slug means "generate it" on create and "keep the current one" on update.
  const slug = f.slug.trim();
  if (slug) payload.slug = slug;

  return payload;
}

/* ------------------------------------- validation ------------------------------------- */

const isInt = (n) => Number.isInteger(n);

/** Returns { fieldKey: message }. Row errors use keys like "variants.2.sku". */
export function validateForm(f) {
  const e = {};

  if (!f.name.trim()) e.name = 'Product name is required.';
  else if (f.name.trim().length > 255) e.name = 'The name must be 255 characters or fewer.';

  if (f.slug.trim().length > 255) e.slug = 'The slug must be 255 characters or fewer.';
  if (!f.categoryId) e.categoryId = 'Choose a category.';
  if (f.tags.length > 30) e.tags = 'You can add up to 30 tags.';

  const base = toNumber(f.basePrice);
  if (base === null) e.basePrice = 'Enter the regular price.';
  else if (!Number.isFinite(base) || base < 0) e.basePrice = 'Enter a valid price.';

  const discount = toNumber(f.discountPrice);
  if (discount !== null) {
    if (!Number.isFinite(discount) || discount < 0) e.discountPrice = 'Enter a valid price.';
    else if (base !== null && Number.isFinite(base) && discount > base) {
      e.discountPrice = 'The discount price cannot be higher than the regular price.';
    }
  }

  if (f.flashEnabled) {
    const price = toNumber(f.flashPrice);
    if (price === null || !Number.isFinite(price) || price < 0) e.flashPrice = 'Enter the flash sale price.';

    if (!f.flashEndsAt) e.flashEndsAt = 'Choose when the flash sale ends.';
    else if (f.flashStartsAt && new Date(f.flashEndsAt) <= new Date(f.flashStartsAt)) {
      e.flashEndsAt = 'The end time must be after the start time.';
    }
  }

  const weight = toNumber(f.weightGrams);
  if (weight !== null && (!isInt(weight) || weight < 0)) e.weightGrams = 'Enter whole grams (0 or more).';

  const stock = toNumber(f.stockQuantity);
  if (stock === null || !isInt(stock)) e.stockQuantity = 'Enter a whole number.';

  const low = toNumber(f.lowStockThreshold);
  if (low === null || !isInt(low) || low < 0) e.lowStockThreshold = 'Enter a whole number (0 or more).';

  const sort = toNumber(f.sortOrder);
  if (sort === null || !isInt(sort) || sort < 0) e.sortOrder = 'Enter a whole number (0 or more).';

  if (f.shortDescription.length > 2000) e.shortDescription = 'Keep the short description under 2000 characters.';
  if (f.metaTitle.length > 255) e.metaTitle = 'The meta title must be 255 characters or fewer.';
  if (f.metaDescription.length > 1000) e.metaDescription = 'The meta description must be 1000 characters or fewer.';
  if (f.metaKeywords.length > 1000) e.metaKeywords = 'The keywords must be 1000 characters or fewer.';

  f.attributes.forEach((row, i) => {
    const key = row.key.trim();
    const value = row.value.trim();
    if ((key || value) && !(key && value)) e[`attributes.${i}`] = 'Fill in both the name and the value, or remove the row.';
  });

  const seen = new Set();
  f.variants.forEach((v, i) => {
    const sku = v.sku.trim();
    if (!sku) e[`variants.${i}.sku`] = 'SKU is required.';
    else if (sku.length > 100) e[`variants.${i}.sku`] = 'SKU is too long.';
    else if (seen.has(sku.toLowerCase())) e[`variants.${i}.sku`] = `Duplicate SKU: ${sku}`;
    seen.add(sku.toLowerCase());

    if (!v.attributeName.trim()) e[`variants.${i}.attributeName`] = 'Option name is required.';
    if (!v.attributeValue.trim()) e[`variants.${i}.attributeValue`] = 'Option value is required.';

    const adjustment = toNumber(v.priceAdjustment);
    if (adjustment !== null && !Number.isFinite(adjustment)) e[`variants.${i}.priceAdjustment`] = 'Enter a number.';

    const override = toNumber(v.priceOverride);
    if (override !== null && (!Number.isFinite(override) || override < 0)) e[`variants.${i}.priceOverride`] = 'Enter a valid price.';

    const qty = toNumber(v.stockQuantity);
    if (qty === null || !isInt(qty)) e[`variants.${i}.stockQuantity`] = 'Stock must be a whole number.';
  });

  f.faqs.forEach((row, i) => {
    const q = row.question.trim();
    const a = row.answer.trim();
    if ((q || a) && !(q && a)) e[`faqs.${i}`] = 'Fill in both the question and the answer, or remove the row.';
  });

  return e;
}

const SERVER_FIELD_MAP = {
  'flash.price': 'flashPrice',
  'flash.startsAt': 'flashStartsAt',
  'flash.endsAt': 'flashEndsAt',
};

/** API validation errors ([{ field, message }]) -> { formKey: message }. */
export function readServerIssues(error) {
  const list = error?.response?.data?.errors;
  const issues = {};

  if (Array.isArray(list)) {
    for (const { field, message } of list) {
      const key = SERVER_FIELD_MAP[field] ?? String(field ?? '');
      if (key && !issues[key]) issues[key] = message;
    }
  }

  return issues;
}

/** Returns a new array with the item at `index` moved by `direction` (-1 / +1). */
export function moveItem(list, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= list.length) return list;

  const next = [...list];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Moves an item from one index to another (drag and drop). */
export function reorder(list, from, to) {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;

  const next = [...list];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}