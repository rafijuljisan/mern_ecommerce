import { DeviceToken } from '../../models/DeviceToken.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

/** Laravel reads input from the query string AND the body (the body wins): DELETE /device-tokens?token=... works too. */
export const mergeQuery = (req, _res, next) => {
  req.body = { ...req.query, ...(req.body ?? {}) };
  next();
};

/** updateOrCreate by token: the same phone logging in as another admin moves the token to that admin. */
export const store = asyncHandler(async (req, res) => {
  const { token, platform } = req.body;
  const set = { user: req.user._id, platform: platform ?? 'android', lastUsedAt: new Date() };

  try {
    await DeviceToken.updateOne({ token }, { $set: set }, { upsert: true });
  } catch (err) {
    if (err?.code !== 11000) throw err;
    await DeviceToken.updateOne({ token }, { $set: set }); // two registrations raced, the token exists now
  }

  res.json({ message: 'Device registered.' });
});

export const destroy = asyncHandler(async (req, res) => {
  await DeviceToken.deleteMany({ user: req.user._id, token: req.body.token });
  res.json({ message: 'Device unregistered.' });
});