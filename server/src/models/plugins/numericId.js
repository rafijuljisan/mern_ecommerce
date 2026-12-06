import { nextId } from '../../utils/sequence.js';

/**
 * Gives a model an integer `numericId` (Laravel-style auto-increment id) next to Mongo's `_id`.
 * The existing Flutter admin app was built against integer ids, so the /api/v1 layer uses these.
 * Migrated rows keep their original MySQL id here, new rows continue after the highest one.
 */
export function numericIdPlugin(schema) {
  schema.add({ numericId: { type: Number, index: { unique: true, sparse: true } } });

  schema.pre('validate', async function assignNumericId(next) {
    try {
      if (this.isNew && this.numericId == null) this.numericId = await nextId(this.constructor.modelName);
      next();
    } catch (err) {
      next(err);
    }
  });
}

/** Lazily gives an old document its id (documents created before the plugin existed). */
export async function ensureNumericId(doc) {
  if (doc.numericId != null) return doc.numericId;
  const id = await nextId(doc.constructor.modelName);
  await doc.constructor.updateOne({ _id: doc._id, numericId: { $exists: false } }, { $set: { numericId: id } });
  const fresh = await doc.constructor.findById(doc._id).select('numericId').lean();
  doc.numericId = fresh.numericId;
  return fresh.numericId;
}
