import { DeviceToken } from '../../models/DeviceToken.js';
import { isConfigured, pushToUser } from '../../services/pushNotifications.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

function readToken(body) {
  const token = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!token || token.length > 255) throw ApiError.badRequest('A valid device token is required.');
  return token;
}

/** Registers this browser for the signed-in admin. A token belongs to whoever registered it last (shared computers). */
export const store = asyncHandler(async (req, res) => {
  const token = readToken(req.body);
  const set = { user: req.user._id, platform: 'web', lastUsedAt: new Date() };

  try {
    await DeviceToken.updateOne({ token }, { $set: set }, { upsert: true });
  } catch (err) {
    if (err?.code !== 11000) throw err;
    await DeviceToken.updateOne({ token }, { $set: set }); // two registrations raced, the token exists now
  }

  res.json({ success: true, data: { registered: true } });
});

export const destroy = asyncHandler(async (req, res) => {
  const token = readToken(req.body);
  await DeviceToken.deleteMany({ user: req.user._id, platform: 'web', token });

  res.json({ success: true, data: { registered: false } });
});

/** Sends a test push to every device of the signed-in admin. */
export const test = asyncHandler(async (req, res) => {
  if (!isConfigured()) {
    throw ApiError.badRequest('Push is not set up on the server (FIREBASE_CREDENTIALS is empty).');
  }

  const devices = await DeviceToken.countDocuments({ user: req.user._id });
  if (devices === 0) {
    throw ApiError.badRequest('No device is registered yet. Turn desktop alerts on first.');
  }

  await pushToUser(req.user._id, {
    title: 'Test notification',
    body: 'Desktop alerts are working.',
    data: { type: 'test', url: '/dashboard' },
  });

  res.json({ success: true, data: { devices } });
});