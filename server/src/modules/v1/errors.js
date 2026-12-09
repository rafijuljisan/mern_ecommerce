import { ApiError } from '../../utils/ApiError.js';

/** [{ field, message }] -> { field: [messages] } (Laravel's validation error bag). */
export function groupErrors(list = []) {
  const bag = {};
  for (const { field, message } of list) (bag[field] ||= []).push(message);
  return bag;
}

/** Laravel's validation summary: the first message, plus "(and N more errors)". */
export function laravelMessage(bag) {
  const all = Object.values(bag).flat();
  if (!all.length) return 'The given data was invalid.';
  return all.length === 1 ? all[0] : `${all[0]} (and ${all.length - 1} more error${all.length > 2 ? 's' : ''})`;
}

/** Throws a Laravel-style 422 for one field, e.g. fieldError('email', 'The provided credentials are incorrect.'). */
export const fieldError = (field, message) => new ApiError(422, message, [{ field, message }]);

/**
 * Turns any error into the JSON the existing mobile app already understands:
 *   401 {message:'Unauthenticated.'}   403 {message:'This action is unauthorized.'}
 *   422 {message, errors:{field:[...]}}  anything else {message}
 */
// eslint-disable-next-line no-unused-vars
export function v1ErrorHandler(err, _req, res, _next) {
  let status = err.statusCode || err.status || 500;
  let body;

  if (err.name === 'JsonWebTokenError') status = 401;
  if (err.type === 'entity.parse.failed') status = 400;
  if (err.name === 'CastError') status = 404;

  if (status === 401) body = { message: 'Unauthenticated.' };
  else if (status === 403) body = { message: 'This action is unauthorized.' };
  else if (status === 429) body = { message: 'Too Many Attempts.' };
  else if (status === 422 && err.errors?.length) {
    const errors = groupErrors(err.errors);
    body = { message: laravelMessage(errors), errors };
  } else if (status >= 500 && !err.isOperational) {
    // Unexpected crash: hide the details. Deliberate ApiErrors (502 courier down, 503 PDF engine) keep their message, like Laravel.
    console.error(err);
    body = { message: 'Server Error' };
  } else body = { message: err.message || 'Error' };

  res.status(status).json(body);
}

export const v1NotFound = (req, _res, next) =>
  next(new ApiError(404, `The route ${req.originalUrl.split('?')[0].replace(/^\//, '')} could not be found.`));
