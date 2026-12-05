import { ApiError } from '../utils/ApiError.js';

/**
 * validate({ body?, query?, params? }) — each value is a zod schema.
 * Parsed (and coerced/stripped) data replaces the original request values.
 */
export const validate = (schemas) => (req, _res, next) => {
  const errors = [];

  for (const key of ['body', 'query', 'params']) {
    if (!schemas[key]) continue;

    const result = schemas[key].safeParse(req[key]);

    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          field: [key === 'body' ? null : key, ...issue.path].filter(Boolean).join('.'),
          message: issue.message,
        });
      }
    } else {
      req[key] = result.data;
    }
  }

  if (errors.length) {
    return next(new ApiError(422, 'Validation failed', errors));
  }
  next();
};
