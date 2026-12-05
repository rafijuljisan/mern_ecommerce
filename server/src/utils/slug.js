/**
 * Unicode-aware slug: keeps letters, numbers and combining marks, so Bengali
 * product names produce readable slugs instead of being stripped to nothing.
 */
export function slugify(input) {
  return String(input ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

/** Returns a slug that is unique in `Model` (appends -2, -3, ... when taken). */
export async function uniqueSlug(Model, base, { excludeId, field = 'slug' } = {}) {
  const root = slugify(base) || 'item';
  let candidate = root;
  let i = 1;

  // eslint-disable-next-line no-await-in-loop
  while (await Model.exists({ [field]: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    i += 1;
    candidate = `${root}-${i}`;
  }
  return candidate;
}
