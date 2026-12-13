import mongoose from 'mongoose';
import { Product } from '../../models/Product.js';
import { Category } from '../../models/Category.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { uniqueSlug } from '../../utils/slug.js';
import { deleteImages } from '../../services/imageService.js';
import { deleteReviewsForProducts } from '../reviews/reviews.service.js';
import { descendantIds } from '../categories/categories.service.js';
import { presentAdminFull, presentAdminRow, presentCard, presentDetail } from './presenter.js';

const CATEGORY_POPULATE = { path: 'category', select: 'name slug' };
const LIVE = { isActive: true, status: 'published' };

/* ----------------------------- storefront ----------------------------- */

const PUBLIC_SORT = {
  featured: { isFeatured: -1, sortOrder: 1, createdAt: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  price_asc: { sortPrice: 1, _id: 1 },
  price_desc: { sortPrice: -1, _id: 1 },
  top_rated: { 'rating.average': -1, 'rating.count': -1, _id: 1 },
  ending_soon: { 'flash.endsAt': 1, _id: 1 },
  name: { name: 1, _id: 1 },
};

export async function publicList(q) {
  const now = new Date();
  const and = [];

  if (q.category) {
    const category = await Category.findOne({ slug: q.category, isActive: true }).select('_id').lean();
    if (!category) return { items: [], meta: buildMeta(q.page, q.limit, 0) };
    // aggregate() does not cast values the way find() does, so the ids must be real ObjectIds here.
    const ids = (await descendantIds(category._id)).map((id) => new mongoose.Types.ObjectId(id));
    and.push({ $or: [{ category: { $in: ids } }, { categories: { $in: ids } }] });
  }

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({ $or: [{ name: rx }, { tags: rx }, { shortDescription: rx }] });
  }

  if (q.flash) {
    and.push({
      'flash.enabled': true,
      'flash.price': { $ne: null },
      $and: [
        { $or: [{ 'flash.startsAt': null }, { 'flash.startsAt': { $lte: now } }] },
        { $or: [{ 'flash.endsAt': null }, { 'flash.endsAt': { $gte: now } }] },
      ],
    });
  }

  if (q.inStock) and.push({ $or: [{ trackStock: false }, { stockQuantity: { $gt: 0 } }] });

  const match = { ...LIVE };
  if (q.tag) match.tags = q.tag;
  if (q.featured !== undefined) match.isFeatured = q.featured;
  if (q.minRating !== undefined) match['rating.average'] = { $gte: q.minRating };
  if (and.length) match.$and = and;

  // Price filters/sorting use the discount (or base) price; flash prices are not considered here.
  const priceMatch = {};
  if (q.minPrice !== undefined) priceMatch.$gte = q.minPrice;
  if (q.maxPrice !== undefined) priceMatch.$lte = q.maxPrice;

  const pipeline = [
    { $match: match },
    { $addFields: { sortPrice: { $ifNull: ['$discountPrice', '$basePrice'] } } },
    ...(Object.keys(priceMatch).length ? [{ $match: { sortPrice: priceMatch } }] : []),
    ...(q.onSale ? [{ $match: { $expr: { $lt: ['$sortPrice', '$basePrice'] } } }] : []),
    { $sort: PUBLIC_SORT[q.sort] },
    {
      $facet: {
        items: [
          { $skip: (q.page - 1) * q.limit },
          { $limit: q.limit },
          { $project: { description: 0, faqs: 0 } },
        ],
        total: [{ $count: 'n' }],
      },
    },
  ];

  const [result] = await Product.aggregate(pipeline);
  const total = result?.total?.[0]?.n ?? 0;

  return { items: (result?.items ?? []).map((p) => presentCard(p, now)), meta: buildMeta(q.page, q.limit, total) };
}

export async function publicBySlug(slug) {
  const product = await Product.findOne({ slug, ...LIVE }).populate(CATEGORY_POPULATE).lean();
  if (!product) throw ApiError.notFound('Product not found');

  const related = await Product.find({
    ...LIVE,
    _id: { $ne: product._id },
    category: product.category?._id ?? product.category,
  })
    .sort({ isFeatured: -1, createdAt: -1 })
    .limit(8)
    .select('-description -faqs')
    .lean();

  return presentDetail(product, related);
}

/* -------------------------------- admin ------------------------------- */

export async function adminList(q) {
  const filter = {};
  const and = [];

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    and.push({ $or: [{ name: rx }, { slug: rx }, { tags: rx }, { 'variants.sku': rx }] });
  }
  if (q.category) and.push({ $or: [{ category: q.category }, { categories: q.category }] });
  if (q.stock === 'out') and.push({ trackStock: true, stockQuantity: { $lte: 0 } });
  if (q.stock === 'in') and.push({ $or: [{ trackStock: false }, { stockQuantity: { $gt: 0 } }] });
  if (q.stock === 'low') {
    and.push({
      trackStock: true,
      $expr: { $and: [{ $gt: ['$stockQuantity', 0] }, { $lte: ['$stockQuantity', '$lowStockThreshold'] }] },
    });
  }

  if (q.status) filter.status = q.status;
  if (q.isActive !== undefined) filter.isActive = q.isActive;
  if (q.isFeatured !== undefined) filter.isFeatured = q.isFeatured;
  if (and.length) filter.$and = and;

  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort({ [q.sort]: q.order === 'asc' ? 1 : -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .select('-description -faqs')
      .populate(CATEGORY_POPULATE)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return { items: items.map(presentAdminRow), meta: buildMeta(q.page, q.limit, total) };
}

export async function adminGet(id) {
  const product = await Product.findById(id).populate(CATEGORY_POPULATE).lean();
  if (!product) throw ApiError.notFound('Product not found');
  return presentAdminFull(product);
}

async function assertSkusUnique(variants = [], excludeId) {
  const seen = new Set();
  for (const { sku } of variants) {
    const key = sku.toLowerCase();
    if (seen.has(key)) {
      throw new ApiError(422, `Duplicate SKU in this product: ${sku}`, [{ field: 'variants', message: `Duplicate SKU: ${sku}` }]);
    }
    seen.add(key);
  }

  if (!variants.length) return;
  const skus = variants.map((v) => v.sku);
  const clash = await Product.findOne({
    'variants.sku': { $in: skus },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  })
    .select('name variants.sku')
    .lean();

  if (clash) {
    const sku = clash.variants.find((v) => skus.includes(v.sku))?.sku;
    throw ApiError.conflict(`SKU "${sku}" is already used by "${clash.name}"`);
  }
}

export async function checkSku({ sku, excludeProductId }) {
  const clash = await Product.findOne({
    'variants.sku': sku,
    ...(excludeProductId ? { _id: { $ne: excludeProductId } } : {}),
  })
    .select('name')
    .lean();

  return clash ? { available: false, usedBy: clash.name } : { available: true };
}

function normaliseImages(images) {
  const sorted = [...images].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  const found = sorted.findIndex((i) => i.isPrimary);
  const primaryIndex = found === -1 ? 0 : found;
  return sorted.map((img, index) => ({
    file: img.file,
    alt: img.alt ?? '',
    sortOrder: index,
    isPrimary: index === primaryIndex,
  }));
}

const referencedFiles = (p) => [
  ...(p.images ?? []).map((i) => i.file),
  ...(p.variants ?? []).map((v) => v.imageFile),
  p.ogImage,
];

const COPY_FIELDS = [
  'name', 'basePrice', 'discountPrice', 'isFreeShipping', 'weightGrams', 'shortDescription', 'description',
  'metaTitle', 'metaDescription', 'metaKeywords', 'ogImage', 'isActive', 'hasLandingPage', 'status',
  'isFeatured', 'stockQuantity', 'lowStockThreshold', 'trackStock', 'sortOrder', 'tags',
];

async function toDocData(body, existing) {
  const data = {};
  for (const key of COPY_FIELDS) if (body[key] !== undefined) data[key] = body[key];

  if (body.categoryId !== undefined) {
    if (!(await Category.exists({ _id: body.categoryId }))) {
      throw new ApiError(422, 'Category not found', [{ field: 'categoryId', message: 'Category not found' }]);
    }
    data.category = body.categoryId;
  }

  if (body.extraCategoryIds !== undefined) {
    const mainId = String(data.category ?? existing?.category ?? '');
    const ids = [...new Set(body.extraCategoryIds)].filter((id) => id !== mainId);
    const found = await Category.countDocuments({ _id: { $in: ids } });
    if (found !== ids.length) {
      throw new ApiError(422, 'One or more extra categories do not exist', [{ field: 'extraCategoryIds', message: 'Unknown category' }]);
    }
    data.categories = ids;
  }

  if (body.flash !== undefined) {
    data.flash = {
      enabled: body.flash.enabled,
      price: body.flash.price ?? null,
      startsAt: body.flash.startsAt ?? null,
      endsAt: body.flash.endsAt ?? null,
    };
  }

  if (body.slug) data.slug = await uniqueSlug(Product, body.slug, { excludeId: existing?._id });
  else if (!existing) data.slug = await uniqueSlug(Product, body.name);

  if (body.attributes) data.attributes = body.attributes;
  if (body.images) data.images = normaliseImages(body.images);
  if (body.faqs) data.faqs = body.faqs.map(({ libraryId, ...f }) => ({ ...f, libraryId: libraryId ?? null }));

  if (body.variants) {
    const known = new Set((existing?.variants ?? []).map((v) => String(v._id)));
    data.variants = body.variants.map(({ id, ...v }) => ({ ...(id && known.has(id) ? { _id: id } : {}), ...v }));
  }

  return data;
}

export async function createProduct(body) {
  await assertSkusUnique(body.variants);
  const doc = await Product.create(await toDocData(body, null));
  return adminGet(doc.id);
}

export async function updateProduct(id, body) {
  const doc = await Product.findById(id);
  if (!doc) throw ApiError.notFound('Product not found');

  if (body.variants) await assertSkusUnique(body.variants, doc._id);

  const before = referencedFiles(doc);
  doc.set(await toDocData(body, doc));
  await doc.save();

  const after = new Set(referencedFiles(doc));
  await deleteImages(before.filter((f) => f && !after.has(f)));

  return adminGet(id);
}

export async function deleteProduct(id) {
  const doc = await Product.findById(id);
  if (!doc) throw ApiError.notFound('Product not found');
  await doc.deleteOne();
  await deleteImages(referencedFiles(doc));
  await deleteReviewsForProducts([doc._id]);
}

export async function toggleField(id, field) {
  const doc = await Product.findById(id).select(field);
  if (!doc) throw ApiError.notFound('Product not found');
  doc[field] = !doc[field];
  await doc.save();
  return { id: String(doc._id), [field]: doc[field] };
}

export async function bulk({ action, ids }, user) {
  const where = { _id: { $in: ids } };

  const simple = {
    activate: { isActive: true },
    deactivate: { isActive: false },
    feature: { isFeatured: true },
    unfeature: { isFeatured: false },
  };

  if (simple[action]) {
    const result = await Product.updateMany(where, { $set: simple[action] });
    return { affected: result.modifiedCount };
  }

  // action === 'delete'
  if (!user.can('products.delete')) throw ApiError.forbidden();
  const docs = await Product.find(where).select('images variants.imageFile ogImage').lean();
  const result = await Product.deleteMany(where);
  await deleteImages(docs.flatMap(referencedFiles));
  await deleteReviewsForProducts(docs.map((doc) => doc._id));
  return { affected: result.deletedCount };
}
