import { FraudList } from '../../models/FraudList.js';
import { ApiError } from '../../utils/ApiError.js';
import { normalizeBdPhone } from '../../utils/bdPhone.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { buildMeta } from '../../utils/pagination.js';

/** Same clean-up as Laravel's FraudLists::normalizePhone(), used when the number is not a valid BD mobile. */
function looseNormalize(phone) {
  let value = String(phone).replace(/[\s\-()]/g, '');
  if (value.startsWith('+880')) value = `0${value.slice(4)}`;
  if (value.startsWith('880') && value.length === 13) value = `0${value.slice(3)}`;
  return value;
}

/** The format the order fraud guard looks phones up in. */
export const listPhone = (phone) => normalizeBdPhone(phone) ?? looseNormalize(phone);

export function presentEntry(row) {
  return {
    id: String(row._id),
    type: row.type,
    value: row.value,
    listType: row.listType,
    reason: row.reason ?? null,
    createdBy: row.createdBy?.name ? { id: String(row.createdBy._id), name: row.createdBy.name } : null,
    createdAt: row.createdAt,
  };
}

/**
 * updateOrCreate on (type, value). Goes through document save(), so the Activity Log records it.
 * Used by the Fraud Lists page and by "Mark as fraud" on an order.
 */
export async function saveEntry({ type, value, listType, reason }, user) {
  const clean = type === 'phone' ? listPhone(value) : String(value ?? '').trim();
  if (!clean) throw new ApiError(422, 'Enter a value');

  const existing = await FraudList.findOne({ type, value: clean });

  if (existing) {
    existing.listType = listType;
    existing.reason = reason || null;
    existing.createdBy = user._id;
    await existing.save();
    return existing;
  }

  return FraudList.create({ type, value: clean, listType, reason: reason || null, createdBy: user._id });
}

export async function list(q) {
  const filter = {
    ...(q.search ? { value: new RegExp(escapeRegex(q.search), 'i') } : {}),
    ...(q.listType ? { listType: q.listType } : {}),
  };

  const [rows, total] = await Promise.all([
    FraudList.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit)
      .populate('createdBy', 'name')
      .lean(),
    FraudList.countDocuments(filter),
  ]);

  return { items: rows.map(presentEntry), meta: buildMeta(q.page, q.limit, total) };
}

export async function create(body, user) {
  const entry = await saveEntry(body, user);
  await entry.populate('createdBy', 'name');
  return presentEntry(entry.toObject());
}

export async function remove(id) {
  const entry = await FraudList.findById(id);
  if (!entry) throw ApiError.notFound('Entry not found');
  await entry.deleteOne();
}