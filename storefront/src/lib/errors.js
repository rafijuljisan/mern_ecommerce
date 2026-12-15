/**
 * Turns an axios error into something a form can show.
 * `fieldErrors` maps a field name to its first message ({ email: 'Enter a valid email' }).
 */
export function parseApiError(error, fallback = 'Something went wrong. Please try again.') {
  const response = error?.response;
  const status = response?.status ?? null;
  const data = response?.data;

  const fieldErrors = {};
  if (Array.isArray(data?.errors)) {
    for (const item of data.errors) {
      if (item?.field && !fieldErrors[item.field]) fieldErrors[item.field] = item.message;
    }
  }

  let message = fallback;
  if (!response) {
    message =
      error?.code === 'ECONNABORTED'
        ? 'The request took too long. Please try again.'
        : 'We could not reach the server. Check your connection and try again.';
  } else if (status < 500 && typeof data?.message === 'string' && data.message) {
    message = data.message;
  }

  return { status, message, fieldErrors };
}
