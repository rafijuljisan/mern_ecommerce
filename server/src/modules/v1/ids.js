import { ApiError } from '../../utils/ApiError.js';

/** "123" -> 123, anything else -> null (Laravel route model binding then answers 404). */
export const parseId = (raw) => (/^\d{1,12}$/.test(String(raw)) ? Number(raw) : null);

export const notFoundModel = (model, id) => new ApiError(404, `No query results for model [App\\Models\\${model}] ${id}`);

/** Loads a document by its integer id, or throws Laravel's 404. */
export async function loadByNumericId(Model, raw) {
  const id = parseId(raw);
  const doc = id === null ? null : await Model.findOne({ numericId: id });
  if (!doc) throw notFoundModel(Model.modelName, raw);
  return doc;
}

/** Map of integer id -> Mongo _id for a set of documents. */
export async function objectIdsFor(Model, numericIds) {
  const ids = [...new Set(numericIds.filter((n) => Number.isInteger(n)))];
  if (!ids.length) return new Map();
  const rows = await Model.find({ numericId: { $in: ids } }).select('numericId').lean();
  return new Map(rows.map((r) => [r.numericId, r._id]));
}

/** Map of Mongo _id (string) -> integer id. */
export async function numericIdsFor(Model, objectIds) {
  const ids = [...new Set(objectIds.filter(Boolean).map(String))];
  if (!ids.length) return new Map();
  const rows = await Model.find({ _id: { $in: ids } }).select('numericId').lean();
  return new Map(rows.map((r) => [String(r._id), r.numericId ?? null]));
}
