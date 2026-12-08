/**
 * Normalises an Axios error into { message, fieldErrors, status }.
 * Understands both shapes the backend can produce:
 *   errors: [{ field, message }]      (Express API)
 *   errors: { field: ['message'] }    (Laravel-style v1 API)
 */
export function parseApiError(error, fallback = 'Something went wrong. Please try again.') {
  if (!error?.response) {
    return {
      message: 'Cannot reach the server. Check your connection and try again.',
      fieldErrors: {},
      status: null,
    };
  }

  const { data, status } = error.response;
  const fieldErrors = {};
  const raw = data?.errors;

  if (Array.isArray(raw)) {
    for (const item of raw) {
      const key = String(item?.field ?? item?.path ?? '').split('.').pop();
      if (key && !fieldErrors[key]) fieldErrors[key] = item.message;
    }
  } else if (raw && typeof raw === 'object') {
    for (const [field, messages] of Object.entries(raw)) {
      const key = field.split('.').pop();
      fieldErrors[key] = Array.isArray(messages) ? messages[0] : String(messages);
    }
  }

  return { message: data?.message || fallback, fieldErrors, status };
}