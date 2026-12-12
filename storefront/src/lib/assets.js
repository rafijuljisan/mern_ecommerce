const BASE = (import.meta.env.VITE_ASSET_URL || '').replace(/\/+$/, '');
const IMAGE_REF = /^[a-z]+\/[a-f0-9]{32}$/;

/**
 * Public URL for a stored image reference ("settings/<uuid>").
 * size: thumb (300px) | md (800px) | lg (1600px). Full URLs and legacy paths are passed through.
 */
export function assetUrl(ref, size = 'md') {
  if (!ref) return null;
  if (/^https?:\/\//i.test(ref)) return ref;

  const path = IMAGE_REF.test(ref) ? `${ref}-${size}.webp` : String(ref).replace(/^\/+/, '');
  return `${BASE}/uploads/${path}`;
}