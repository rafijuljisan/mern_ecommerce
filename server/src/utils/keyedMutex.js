const tails = new Map();

/** Runs fn after every earlier call with the same key has finished (single-process mutex). */
export async function withLock(key, fn) {
  const previous = tails.get(key) ?? Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const tail = previous.then(() => current);
  tails.set(key, tail);

  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (tails.get(key) === tail) tails.delete(key);
  }
}