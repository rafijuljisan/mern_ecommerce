import { z } from 'zod';
import { boolish, imageKey, objectId } from '../../validators/common.js';

const MAX_PHOTOS = 5;

const reviewPhoto = imageKey.refine((value) => value.startsWith('reviews/'), 'Invalid review photo');
const reviewAvatar = imageKey.refine((value) => value.startsWith('avatars/'), 'Invalid avatar image');

/** Empty strings (multipart forms, cleared inputs) become null. `undefined` stays undefined so partial updates leave the field alone. */
const nullableText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((value) => (value === undefined ? undefined : value || null));

const rating = z.coerce.number().int('Choose a whole star rating').min(1, 'Choose a rating').max(5, 'Choose a rating');

/* ---------------------------------- admin ---------------------------------- */

const adminBase = z.object({
  productId: objectId,
  reviewerName: z.string().trim().min(1, 'The reviewer name is required').max(100),
  avatar: reviewAvatar.nullable().optional(),
  rating,
  title: nullableText(150),
  body: z.string().trim().min(1, 'The review text is required').max(2000),
  isVerifiedPurchase: z.boolean(),
  isApproved: z.boolean(),
  photos: z.array(reviewPhoto).max(MAX_PHOTOS, `A review can have at most ${MAX_PHOTOS} photos`),
});

// Defaults apply on create only: on update, a field that is not sent must stay untouched.
const createBase = adminBase.extend({
  isVerifiedPurchase: z.boolean().default(true),
  isApproved: z.boolean().default(true),
  photos: z.array(reviewPhoto).max(MAX_PHOTOS, `A review can have at most ${MAX_PHOTOS} photos`).default([]),
});

export const createReviewSchema = { body: createBase };
export const updateReviewSchema = { body: adminBase.partial() };

export const bulkReviewSchema = {
  body: z.object({
    action: z.enum(['approve', 'reject', 'delete']),
    ids: z.array(objectId).min(1).max(200),
  }),
};

export const adminReviewQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'approved', 'all']).default('all'),
  search: z.string().trim().max(100).optional(),
  productId: objectId.optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  sort: z.enum(['newest', 'oldest', 'highest', 'lowest']).default('newest'),
});

/* --------------------------------- storefront --------------------------------- */

export const publicReviewQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(10),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  withPhotos: boolish.optional(),
  sort: z.enum(['newest', 'highest', 'lowest']).default('newest'),
});

// Sent as multipart/form-data (photos go in the "files" field), so every value arrives as text.
export const submitReviewSchema = {
  body: z.object({
    reviewerName: z.string().trim().max(100).optional(),
    reviewerEmail: z.union([z.literal(''), z.string().trim().toLowerCase().email('Enter a valid email address').max(150)]).optional(),
    rating,
    title: nullableText(150),
    body: nullableText(2000),
    website: z.string().max(200).optional(), // honeypot: real visitors never fill it in
  }),
};
