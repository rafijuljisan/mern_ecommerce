import { FIELDS, FIELD_BY_KEY } from '@/config/settingsSchema';

/**
 * Converts between the API's flat [{ key, value }] list and the form's typed values.
 * Flags are stored as "1"/"0" (the Laravel format) so migrated data and the existing
 * server code keep working.
 */

const TRUE_VALUES = new Set(['1', 'true', 'yes', 'on']);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const CARRYBEE_KEY = 'carrybee_stores';

export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function readField(field, raw) {
  if (field.type === 'switch') {
    if (raw === null || raw === undefined || raw === '') return Boolean(field.default);
    return raw === true || raw === 1 || TRUE_VALUES.has(String(raw).toLowerCase());
  }

  if (raw === null || raw === undefined || (raw === '' && field.type === 'select')) return field.default ?? '';

  return String(raw);
}

/** Stores may be a JSON string (Laravel) or an array. Falls back to the legacy single store id. */
function readCarrybee(raw) {
  let rows = raw.get(CARRYBEE_KEY);

  if (typeof rows === 'string') {
    try {
      rows = JSON.parse(rows);
    } catch {
      rows = [];
    }
  }
  if (!Array.isArray(rows)) rows = [];

  const stores = rows.map((row) => ({ name: String(row?.name ?? ''), store_id: String(row?.store_id ?? '') }));
  const found = rows.findIndex((row) => row?.is_default);
  const legacy = raw.get('carrybee_store_id');

  if (stores.length === 0 && legacy) stores.push({ name: 'Default Store', store_id: String(legacy) });

  return { stores, defaultIndex: found >= 0 ? found : 0 };
}

export function buildValues(list) {
  const raw = new Map(list.map(({ key, value }) => [key, value]));
  const values = {};

  for (const field of FIELDS) values[field.key] = readField(field, raw.get(field.key));
  values[CARRYBEE_KEY] = readCarrybee(raw);

  return values;
}

/** API entries for the given keys, with explicit isPublic flags. */
export function buildEntries(values, keys) {
  const entries = [];

  for (const key of keys) {
    if (key === CARRYBEE_KEY) {
      const stores = values[CARRYBEE_KEY].stores.map((store) => ({
        name: store.name.trim(),
        store_id: store.store_id.trim(),
      }));
      const index = stores[values[CARRYBEE_KEY].defaultIndex] ? values[CARRYBEE_KEY].defaultIndex : 0;

      entries.push({
        key: CARRYBEE_KEY,
        value: JSON.stringify(stores.map((store, i) => ({ ...store, is_default: i === index }))),
        isPublic: false,
      });
      // Mirrored so code that reads the single-store key keeps working.
      entries.push({ key: 'carrybee_store_id', value: stores[index]?.store_id ?? '', isPublic: false });
      continue;
    }

    const field = FIELD_BY_KEY[key];
    if (!field) continue;

    const value = values[key];
    entries.push({
      key,
      value: field.type === 'switch' ? (value ? '1' : '0') : String(value ?? '').trim(),
      isPublic: Boolean(field.public),
    });
  }

  return entries;
}

/* ------------------------------------- validation ------------------------------------- */

function isHttpUrl(text) {
  try {
    const url = new URL(text);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateField(field, raw) {
  if (field.type === 'switch' || field.type === 'image') return null;

  const text = String(raw ?? '').trim();

  if (!text) return field.required ? `${field.label} is required.` : null;

  if (field.maxLength && text.length > field.maxLength) {
    return `${field.label} must be ${field.maxLength} characters or fewer.`;
  }

  if (field.type === 'email' && !EMAIL_RE.test(text)) return 'Enter a valid email address.';
  if (field.type === 'url' && !isHttpUrl(text)) return 'Enter a full URL starting with https://';

  if (field.type === 'number' || field.type === 'range') {
    const number = Number(text);
    if (!Number.isFinite(number)) return 'Enter a valid number.';
    if (field.integer && !Number.isInteger(number)) return 'Enter a whole number.';
    if (field.min !== undefined && number < field.min) return `Must be at least ${field.min}.`;
    if (field.max !== undefined && number > field.max) return `Must be at most ${field.max}.`;
  }

  if (field.pattern && !field.pattern.test(text)) return field.patternMessage ?? 'Invalid format.';

  return null;
}

function validateCarrybee({ stores }) {
  if (stores.length > 20) return 'You can add up to 20 stores.';

  const seen = new Set();

  for (let i = 0; i < stores.length; i += 1) {
    const name = stores[i].name.trim();
    const id = stores[i].store_id.trim();
    const label = `Store ${i + 1}`;

    if (!name) return `${label}: enter a store name.`;
    if (name.length > 100) return `${label}: the name is too long (100 characters max).`;
    if (!id) return `${label}: enter the Carrybee store ID.`;
    if (id.length > 100) return `${label}: the store ID is too long (100 characters max).`;
    if (seen.has(id)) return `${label}: this store ID is already used above.`;
    seen.add(id);
  }

  return null;
}

/** Validates only the given (changed) keys, so old legacy values never block a save. */
export function validateKeys(values, keys) {
  const errors = {};

  for (const key of keys) {
    const message =
      key === CARRYBEE_KEY ? validateCarrybee(values[CARRYBEE_KEY]) : validateField(FIELD_BY_KEY[key] ?? {}, values[key]);

    if (message) errors[key] = message;
  }

  return errors;
}