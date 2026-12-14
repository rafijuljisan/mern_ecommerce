/**
 * The order success page is private: the server only shows it to whoever holds the token it
 * returned when the order was placed. The token lives in this tab's sessionStorage.
 */
const key = (id) => `sf:order-token:${id}`;

export function saveOrderToken(id, token) {
  if (!id || !token) return;
  try {
    sessionStorage.setItem(key(id), token);
  } catch {
    /* private mode: the success page then asks the visitor to use Track order */
  }
}

export function readOrderToken(id) {
  try {
    return sessionStorage.getItem(key(id)) || null;
  } catch {
    return null;
  }
}
