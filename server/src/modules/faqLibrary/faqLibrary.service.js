import mongoose from 'mongoose';
import { FaqLibrary } from '../../models/FaqLibrary.js';
import { Product } from '../../models/Product.js';
import { ApiError } from '../../utils/ApiError.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';

const present = (doc, usageCount = 0) => ({
  id: String(doc._id),
  question: doc.question,
  answer: doc.answer,
  usageCount,
  createdAt: doc.createdAt,
  updatedAt: doc.updatedAt,
});

/** { "<libraryId>": number of product FAQ rows copied from it }. Aggregates do not cast ids, so they are converted here. */
async function usageCounts(ids) {
  if (!ids.length) return new Map();

  const objectIds = ids.map((id) => new mongoose.Types.ObjectId(String(id)));
  const rows = await Product.aggregate([
    { $match: { 'faqs.libraryId': { $in: objectIds } } },
    { $unwind: '$faqs' },
    { $match: { 'faqs.libraryId': { $in: objectIds } } },
    { $group: { _id: '$faqs.libraryId', count: { $sum: 1 } } },
  ]);

  return new Map(rows.map((row) => [String(row._id), row.count]));
}

async function findOrFail(id) {
  const doc = await FaqLibrary.findById(id);
  if (!doc) throw ApiError.notFound('FAQ not found');
  return doc;
}

export async function listFaqs(q) {
  const filter = {};

  if (q.search) {
    const rx = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ question: rx }, { answer: rx }];
  }

  const direction = q.order === 'desc' ? -1 : 1;

  const [items, total] = await Promise.all([
    FaqLibrary.find(filter)
      .sort({ [q.sort]: direction, _id: direction })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .lean(),
    FaqLibrary.countDocuments(filter),
  ]);

  const usage = await usageCounts(items.map((item) => item._id));

  return {
    items: items.map((item) => present(item, usage.get(String(item._id)) ?? 0)),
    meta: buildMeta(q.page, q.limit, total),
  };
}

export async function createFaq(body) {
  const doc = await FaqLibrary.create({ question: body.question, answer: body.answer });
  return present(doc.toObject(), 0);
}

export async function updateFaq(id, body) {
  const doc = await findOrFail(id);
  doc.set(body);
  await doc.save();

  const usage = await usageCounts([doc._id]);
  return present(doc.toObject(), usage.get(String(doc._id)) ?? 0);
}

/**
 * Deletes the library entry. FAQs already copied into products stay as they are;
 * they only lose the link (Laravel: nullOnDelete). Returns how many were unlinked.
 */
export async function deleteFaq(id) {
  const doc = await findOrFail(id);
  await doc.deleteOne();

  const result = await Product.updateMany(
    { 'faqs.libraryId': doc._id },
    { $set: { 'faqs.$[row].libraryId': null } },
    { arrayFilters: [{ 'row.libraryId': doc._id }], timestamps: false }
  );

  return { unlinked: result.modifiedCount };
}
