import { imageUrls } from '../../services/imageService.js';

const photosOf = (list = []) => list.map((photo) => ({ file: photo.file, urls: imageUrls(photo.file) }));

function productInfo(product) {
  if (!product || typeof product !== 'object' || !product.name) return null;

  const primary = (product.images ?? []).find((image) => image.isPrimary) ?? product.images?.[0];

  return {
    id: String(product._id),
    name: product.name,
    slug: product.slug,
    image: imageUrls(primary?.file)?.thumb ?? null,
  };
}

/** One row of the admin Reviews page. Expects `product` and `user` populated. */
export function presentAdminReview(review) {
  const user = review.user && typeof review.user === 'object' && review.user.name ? review.user : null;

  return {
    id: String(review._id),
    product: productInfo(review.product),
    user: user ? { id: String(user._id), name: user.name } : null,
    reviewerName: review.reviewerName,
    reviewerEmail: review.reviewerEmail ?? null,
    avatar: review.avatar ?? null,
    avatarUrls: imageUrls(review.avatar),
    rating: review.rating,
    title: review.title ?? null,
    body: review.body ?? null,
    photos: photosOf(review.photos),
    isApproved: review.isApproved,
    isVerifiedPurchase: review.isVerifiedPurchase,
    createdAt: review.createdAt,
    updatedAt: review.updatedAt,
  };
}

/** A review as customers see it: no email, no internal ids. */
export function presentPublicReview(review) {
  return {
    id: String(review._id),
    name: review.reviewerName,
    avatar: imageUrls(review.avatar),
    rating: review.rating,
    title: review.title ?? null,
    body: review.body ?? null,
    isVerifiedPurchase: review.isVerifiedPurchase,
    photos: photosOf(review.photos).map((photo) => photo.urls),
    createdAt: review.createdAt,
  };
}
