import { runWithActor } from '../utils/requestContext.js';

/**
 * Must run AFTER authenticate. Everything downstream (including Mongoose hooks) can then
 * tell who made the change, like Laravel's auth()->user() inside the activity logger.
 */
export function activityContext(req, _res, next) {
  runWithActor(
    {
      userId: req.user?._id ?? null,
      name: req.user?.name ?? null,
      ip: req.ip ?? null,
    },
    next
  );
}