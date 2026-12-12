/** Port of app/Support/ActivityPresenter.php */

const normalize = (key) => String(key).replace(/[_\s.-]/g, '').toLowerCase();

const HIDDEN_KEYS = new Set(
  [
    'password',
    'passwordHash',
    'rememberToken',
    'tokenVersion',
    'refreshToken',
    'twoFactorSecret',
    'twoFactorRecoveryCodes',
    'createdAt',
    'updatedAt',
  ].map(normalize)
);

const MONEY_KEYS = new Set(['subtotal', 'shippingCost', 'total'].map(normalize));

const MAX_LENGTH = 160;

/** "orderNumber" / "order_number" / "shipping.cost" -> "Order Number" */
export function headline(key) {
  return String(key)
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_.\-\s]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

const limit = (text) => (text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH - 3)}...` : text);

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return date
    .toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    .replace(/\b(am|pm)\b/, (m) => m.toUpperCase());
}

function formatNested(value) {
  if (Array.isArray(value)) {
    return limit(
      value
        .map((item) => {
          if (item && typeof item === 'object') return formatNested(item);
          if (typeof item === 'boolean') return item ? 'Yes' : 'No';
          return String(item ?? 'None');
        })
        .join(', ')
    );
  }

  return limit(
    Object.entries(value)
      .map(([k, item]) => {
        let text;
        if (item && typeof item === 'object') text = formatNested(item);
        else if (typeof item === 'boolean') text = item ? 'Yes' : 'No';
        else text = String(item ?? 'None');
        return `${headline(k)}: ${text}`;
      })
      .join(', ')
  );
}

/** Returns null for empty values so the UI can show "None". */
function formatValue(key, value) {
  if (value === null || value === undefined || value === '') return null;
  if (Array.isArray(value) && value.length === 0) return null;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return Object.keys(value).length === 0 ? null : formatNested(value);

  if (MONEY_KEYS.has(normalize(key)) && Number.isFinite(Number(value))) {
    return `৳${Number(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  if (/(_at|At)$/.test(String(key)) && typeof value === 'string') {
    const formatted = formatDate(value);
    if (formatted) return formatted;
  }

  if (String(key).toLowerCase().includes('status') && typeof value === 'string') return headline(value);

  return limit(String(value));
}

function toRows(data, keys) {
  return keys
    .filter((key) => !HIDDEN_KEYS.has(normalize(key)))
    .map((key) => ({ label: headline(key), value: formatValue(key, data?.[key]) }));
}

const isFilled = (obj) => obj && typeof obj === 'object' && Object.keys(obj).length > 0;

export function presentChanges(properties = {}) {
  const attributes = properties.attributes;
  const old = properties.old;

  const { attributes: _a, old: _o, ip: _ip, ip_address: _ipAddress, ...details } = properties;

  const result = { old: [], new: [], details: [] };

  if (isFilled(attributes) && isFilled(old)) {
    const keys = Object.keys(attributes);
    result.old = toRows(old, keys);
    result.new = toRows(attributes, keys);
  } else if (isFilled(attributes)) {
    result.new = toRows(attributes, Object.keys(attributes));
  } else if (isFilled(old)) {
    result.old = toRows(old, Object.keys(old));
  } else if (isFilled(details)) {
    result.details = toRows(details, Object.keys(details));
  }

  return result;
}

export function presentActivity(row) {
  const properties = row.properties ?? {};

  const description = String(row.description ?? '').trim();
  const note =
    description === '' || description.toLowerCase() === String(row.event ?? '').toLowerCase()
      ? null
      : description;

  const ip = [properties.ip, properties.ip_address].find((v) => typeof v === 'string' && v !== '') ?? null;

  return {
    id: String(row._id),
    createdAt: row.createdAt,
    event: row.event ?? null,
    eventLabel: String(row.event || 'logged').replace(/_/g, ' ').toUpperCase(),
    logName: row.logName ?? 'default',
    logLabel: headline(row.logName ?? 'default'),
    causer: row.causer ? { id: String(row.causer), name: row.causerName ?? 'Deleted user' } : null,
    ip,
    subject: row.subjectType
      ? {
          type: headline(row.subjectType),
          name: row.subjectLabel || (row.subjectId ? `#${row.subjectId}` : null),
        }
      : null,
    note,
    changes: presentChanges(properties),
  };
}