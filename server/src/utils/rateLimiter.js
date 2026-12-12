/**
 * Fixed-window attempt counter, standing in for Laravel's RateLimiter facade. In-process, so it resets on
 * restart (and is per instance if you ever run several API servers).
 */
const buckets = new Map();
const MAX_KEYS = 10_000;

function live(key) {
  const bucket = buckets.get(key);
  if (bucket && bucket.expires <= Date.now()) {
    buckets.delete(key);
    return undefined;
  }
  return bucket;
}

/** RateLimiter::tooManyAttempts($key, $max). */
export const tooManyAttempts = (key, max) => (live(key)?.hits ?? 0) >= max;

/** RateLimiter::hit($key, $decaySeconds): the window starts at the first hit. */
export function hit(key, decaySeconds = 60) {
  let bucket = live(key);
  if (!bucket) {
    if (buckets.size >= MAX_KEYS) for (const stale of buckets.keys()) live(stale);
    bucket = { hits: 0, expires: Date.now() + decaySeconds * 1000 };
    buckets.set(key, bucket);
  }
  bucket.hits += 1;
  return bucket.hits;
}

/** RateLimiter::availableIn($key): whole seconds until the window ends. */
export const availableIn = (key) => Math.max(0, Math.ceil(((live(key)?.expires ?? Date.now()) - Date.now()) / 1000));

/** RateLimiter::clear($key). */
export const clear = (key) => {
  buckets.delete(key);
};