import mongoose from 'mongoose';
import { Order } from '../../models/Order.js';
import { Product } from '../../models/Product.js';
import { MAX_REVIEW_PHOTOS, ProductReview } from '../../models/ProductReview.js';
import { deleteImages, saveImage } from '../../services/imageService.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';
import { presentAdminReview, presentPublicReview } from './reviews.presenter.js';

/**
 * Laravel marks a review as a verified purchase the moment an admin approves it. Kept 1:1;
 * set to false to make approval leave the flag alone (then only the real order check below sets it).
 */
const APPROVAL_MARKS_VERIFIED = true;

/** A customer counts as a verified buyer once an order containing the product reached one of these statuses. */
const VERIFIED_ORDER_STATUSES = ['delivered'];

const LIVE = { isActive: true, status: 'published' };
const PRODUCT_POPULATE = { path: 'product', select: 'name slug images' };
const USER_POPULATE = { path: 'user', select: 'name' };

const ADMIN_SORT = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  highest: { rating: -1, createdAt: -1, _id: -1 },
  lowest: { rating: 1, createdAt: -1, _id: -1 },
};

const PUBLIC_SORT = {
  newest: { createdAt: -1, _id: -1 },
  highest: { rating: -1, createdAt: -1, _id: -1 },
  lowest: { rating: 1, createdAt: -1, _id: -1 },
};

const toObjectIds = (ids) => [...new Set(ids.filter(Boolean).map(String))].map((id) => new mongoose.Types.ObjectId(id));
const round1 = (value) => Math.round(value * 10) / 10;
const filesOf = (review) => [review.avatar, ...(review.photos ?? []).map((photo) => photo.file)].filter(Boolean);

/* ------------------------------ rating bookkeeping ------------------------------ */

/**
 * Recomputes the denormalised product.rating from the approved reviews.
 * updateOne bypasses the Product activity-log hooks, and `timestamps: false` keeps updatedAt honest.
 */
export async function syncProductRatings(productIds) {
  const ids = toObjectIds(productIds);
  if (!ids.length) return;

  const rows = await ProductReview.aggregate([
    { $match: { product: { $in: ids }, isApproved: true } },
    { $group: { _id: '$product', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const byProduct = new Map(rows.map((row) => [String(row._id), row]));

  await Promise.all(
    ids.map((id) => {
      const row = byProduct.get(String(id));
      return Product.updateOne(
        { _id: id },
        { $set: { 'rating.average': row ? round1(row.average) : 0, 'rating.count': row?.count ?? 0 } },
        { timestamps: false }
      );
    })
  );
}

/** Called when products are deleted: their reviews (and photos) go with them. */
export async function deleteReviewsForProducts(productIds) {
  const ids = toObjectIds(productIds);
  if (!ids.length) return;

  const reviews = await ProductReview.find({ product: { $in: ids } }).select('avatar photos').lean();
  await ProductReview.deleteMany({ product: { $in: ids } });
  await deleteImages(reviews.flatMap(filesOf));
}

/** { all, pending, approved, averageRating } across every review (ignores the list filters). */
async function counts() {
  const rows = await ProductReview.aggregate([
    { $group: { _id: '$isApproved', count: { $sum: 1 }, sum: { $sum: '$rating' } } },
  ]);

  const approved = rows.find((row) => row._id === true);
  const pending = rows.find((row) => row._id === false);

  return {
    all: (approved?.count ?? 0) + (pending?.count ?? 0),
    pending: pending?.count ?? 0,
    approved: approved?.count ?? 0,
    averageRating: approved?.count ? round1(approved.sum / approved.count) : 0,
  };
}

export const adminSummary = counts;

/* ----------------------------------- admin ----------------------------------- */

async function assertProductExists(productId) {
  if (!(await Product.exists({ _id: productId }))) {
    throw new ApiError(422, 'Product not found', [{ field: 'productId', message: 'Choose an existing product' }]);
  }
}

async function loadAdmin(id) {
  const review = await ProductReview.findById(id).populate(PRODUCT_POPULATE).populate(USER_POPULATE).lean();
  if (!review) throw ApiError.notFound('Review not found');
  return review;
}

export async function adminList(q) {
  const filter = {};

  if (q.status === 'pending') filter.isApproved = false;
  if (q.status === 'approved') filter.isApproved = true;
  if (q.productId) filter.product = q.productId;
  if (q.rating) filter.rating = q.rating;

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    const products = await Product.find({ name: rx }).select('_id').limit(200).lean();
    filter.$or = [{ reviewerName: rx }, { title: rx }, { body: rx }, { product: { $in: products.map((p) => p._id) } }];
  }

  const [items, total, summary] = await Promise.all([
    ProductReview.find(filter)
      .sort(ADMIN_SORT[q.sort])
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate(PRODUCT_POPULATE)
      .populate(USER_POPULATE)
      .lean(),
    ProductReview.countDocuments(filter),
    counts(),
  ]);

  return { items: items.map(presentAdminReview), meta: { ...buildMeta(q.page, q.limit, total), counts: summary } };
}

export async function adminGet(id) {
  return presentAdminReview(await loadAdmin(id));
}

export async function createReview(body) {
  await assertProductExists(body.productId);

  const review = await ProductReview.create({
    product: body.productId,
    user: null,
    reviewerName: body.reviewerName,
    avatar: body.avatar ?? null,
    rating: body.rating,
    title: body.title ?? null,
    body: body.body,
    photos: body.photos.map((file) => ({ file })),
    isApproved: body.isApproved,
    isVerifiedPurchase: body.isVerifiedPurchase,
  });

  await syncProductRatings([review.product]);
  return adminGet(review.id);
}

export async function updateReview(id, body) {
  const review = await ProductReview.findById(id);
  if (!review) throw ApiError.notFound('Review not found');

  const previousProduct = String(review.product);
  const filesBefore = filesOf(review);

  if (body.productId !== undefined) {
    await assertProductExists(body.productId);
    review.product = body.productId;
  }

  for (const key of ['reviewerName', 'avatar', 'rating', 'title', 'body', 'isVerifiedPurchase', 'isApproved']) {
    if (body[key] !== undefined) review[key] = body[key];
  }
  if (body.photos !== undefined) review.photos = body.photos.map((file) => ({ file }));

  await review.save();

  const filesAfter = new Set(filesOf(review));
  await deleteImages(filesBefore.filter((file) => !filesAfter.has(file)));
  await syncProductRatings([previousProduct, review.product]);

  return adminGet(id);
}

async function moderate(id, approve) {
  const review = await ProductReview.findById(id);
  if (!review) throw ApiError.notFound('Review not found');

  review.isApproved = approve;
  if (approve && APPROVAL_MARKS_VERIFIED) review.isVerifiedPurchase = true;
  await review.save();

  await syncProductRatings([review.product]);
  return adminGet(id);
}

export const approveReview = (id) => moderate(id, true);
export const rejectReview = (id) => moderate(id, false);

export async function deleteReview(id) {
  const review = await ProductReview.findById(id);
  if (!review) throw ApiError.notFound('Review not found');

  await review.deleteOne();
  await deleteImages(filesOf(review));
  await syncProductRatings([review.product]);
}

/**
 * Documents are saved one by one (not updateMany) so every change reaches the activity log.
 * The route allows at most 200 ids.
 */
export async function bulkReviews({ action, ids }, user) {
  // The route lets in anyone holding either permission, so each action is checked here.
  if (!user.can(action === 'delete' ? 'product-reviews.delete' : 'product-reviews.edit')) throw ApiError.forbidden();

  const reviews = await ProductReview.find({ _id: { $in: ids } });
  const files = [];

  for (const review of reviews) {
    if (action === 'delete') {
      files.push(...filesOf(review));
      await review.deleteOne();
    } else {
      review.isApproved = action === 'approve';
      if (action === 'approve' && APPROVAL_MARKS_VERIFIED) review.isVerifiedPurchase = true;
      await review.save();
    }
  }

  await deleteImages(files);
  await syncProductRatings(reviews.map((review) => review.product));

  return { affected: reviews.length };
}

/* ---------------------------------- storefront ---------------------------------- */

async function findLiveProduct(slug) {
  const product = await Product.findOne({ slug, ...LIVE }).select('_id').lean();
  if (!product) throw ApiError.notFound('Product not found');
  return product;
}

/** Approved reviews of one product, plus the numbers for the rating header (average, count, 5-to-1 star breakdown). */
export async function publicList(slug, q) {
  const product = await findLiveProduct(slug);

  const filter = { product: product._id, isApproved: true };
  if (q.rating) filter.rating = q.rating;
  if (q.withPhotos) filter['photos.0'] = { $exists: true };

  const [items, total, rows] = await Promise.all([
    ProductReview.find(filter)
      .sort(PUBLIC_SORT[q.sort])
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    ProductReview.countDocuments(filter),
    ProductReview.aggregate([
      { $match: { product: product._id, isApproved: true } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let count = 0;
  let sum = 0;
  for (const row of rows) {
    breakdown[row._id] = row.count;
    count += row.count;
    sum += row._id * row.count;
  }

  return {
    items: items.map(presentPublicReview),
    meta: { ...buildMeta(q.page, q.limit, total), summary: { average: count ? round1(sum / count) : 0, count, breakdown } },
  };
}

async function hasPurchased(userId, productId) {
  return Boolean(await Order.exists({ user: userId, status: { $in: VERIFIED_ORDER_STATUSES }, 'items.product': productId }));
}

/**
 * A customer (or guest) submits a review. It waits for admin approval, so it does not affect the
 * product rating yet. Photos arrive as multer memory files and are stored in the "reviews" folder.
 */
export async function submitReview({ slug, body, files = [], user = null, ip = null }) {
  const product = await findLiveProduct(slug);

  const reviewerName = body.reviewerName || user?.name;
  if (!reviewerName) {
    throw new ApiError(422, 'Please enter your name', [{ field: 'reviewerName', message: 'Please enter your name' }]);
  }
  if (files.length > MAX_REVIEW_PHOTOS) {
    throw new ApiError(422, `A review can have at most ${MAX_REVIEW_PHOTOS} photos`, [
      { field: 'photos', message: `Attach at most ${MAX_REVIEW_PHOTOS} photos` },
    ]);
  }

  const saved = [];
  try {
    for (const file of files) saved.push((await saveImage(file.buffer, 'reviews')).file);
  } catch {
    await deleteImages(saved);
    throw new ApiError(422, 'One of the photos could not be read as an image', [
      { field: 'photos', message: 'Use JPG, PNG or WebP photos' },
    ]);
  }

  try {
    await ProductReview.create({
      product: product._id,
      user: user?._id ?? null,
      reviewerName,
      reviewerEmail: body.reviewerEmail || user?.email || null,
      rating: body.rating,
      title: body.title ?? null,
      body: body.body ?? null,
      photos: saved.map((file) => ({ file })),
      isApproved: false,
      isVerifiedPurchase: user ? await hasPurchased(user._id, product._id) : false,
      ip,
    });
  } catch (error) {
    await deleteImages(saved);
    throw error;
  }
}
