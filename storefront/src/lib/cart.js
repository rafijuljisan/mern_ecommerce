/**
 * Guest cart, kept in the browser. The server only prices it (POST /api/cart/quote).
 * A line stores display data (name, image, price) so the cart renders instantly; the stored
 * price is only a hint, the server re-prices every line from the database.
 */
export const CART_STORAGE_KEY = 'sf:cart:v1';
export const MAX_LINE_QTY = 100;

/** Same line key the Laravel cart and the server quote use: "productId_variantId" (0 = no variant). */
export const lineKey = (productId, variantId = null) => `${productId}_${variantId ?? 0}`;

const clampQty = (value) => Math.min(MAX_LINE_QTY, Math.max(1, Math.trunc(Number(value)) || 1));
const text = (value) => (value == null || value === '' ? null : String(value));

/** Returns a safe, fully shaped line, or null when `raw` is not a usable cart line. */
export function cleanLine(raw) {
  if (!raw || typeof raw !== 'object' || !raw.productId) return null;

  const price = Number(raw.price);
  return {
    productId: String(raw.productId),
    variantId: text(raw.variantId),
    quantity: clampQty(raw.quantity),
    name: String(raw.name ?? ''),
    slug: String(raw.slug ?? ''),
    image: text(raw.image),
    variantLabel: text(raw.variantLabel),
    price: Number.isFinite(price) && price >= 0 ? price : 0,
  };
}

/** Merges lines with the same product + variant (quantities add up, capped per line). */
export function mergeLines(lines) {
  const merged = new Map();

  for (const line of lines) {
    const key = lineKey(line.productId, line.variantId);
    const existing = merged.get(key);
    merged.set(key, existing ? { ...existing, ...line, quantity: clampQty(existing.quantity + line.quantity) } : line);
  }

  return [...merged.values()];
}

export function addToLines(lines, line) {
  const clean = cleanLine(line);
  return clean ? mergeLines([...lines, clean]) : lines;
}

export const setLineQuantity = (lines, key, quantity) =>
  lines.map((line) => (lineKey(line.productId, line.variantId) === key ? { ...line, quantity: clampQty(quantity) } : line));

export const removeLine = (lines, key) => lines.filter((line) => lineKey(line.productId, line.variantId) !== key);

export const cartCount = (lines) => lines.reduce((sum, line) => sum + line.quantity, 0);

export function readCart() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? mergeLines(parsed.map(cleanLine).filter(Boolean)) : [];
  } catch {
    return [];
  }
}

export function writeCart(lines) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    /* private mode or storage full: the cart still works for this page view */
  }
}
