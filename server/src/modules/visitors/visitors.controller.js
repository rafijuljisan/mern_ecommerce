import { asyncHandler } from '../../utils/asyncHandler.js';
import { ping as pingVisitor, trackPageView } from '../../services/visitorTracker.js';
import { clearSearches, popularSearches, recentSearches, recordSearch } from '../../services/searchLog.js';
import { recordBrowserEvent } from '../../services/browserEvents.js';

const requestMeta = (req) => ({ userAgent: req.get('user-agent'), origin: req.get('origin'), headers: req.headers });

/** 200 { visitor, session } = recorded (store both keys); 204 = ignored (bot, blocked path). */
export const pageView = asyncHandler(async (req, res) => {
  const result = await trackPageView({ body: req.body, ...requestMeta(req) });
  res.set('Cache-Control', 'no-store');

  if (result.status !== 'ok') return res.status(204).end();
  return res.json({ visitor: result.visitor, session: result.session });
});

/** 204 = fine, 410 = no live session for these keys: the script should send a page view. */
export const ping = asyncHandler(async (req, res) => {
  const result = await pingVisitor({ body: req.body, ...requestMeta(req) });
  res.set('Cache-Control', 'no-store');
  res.status(result.status === 'missing' ? 410 : 204).end();
});

/** Server copy of a browser pixel event (same event id, so Meta / TikTok count it once). Always 204. */
export const event = asyncHandler(async (req, res) => {
  await recordBrowserEvent({ body: req.body, ip: req.ip, userAgent: req.get('user-agent') }).catch((err) =>
    console.warn('Browser event skipped:', err.message)
  );
  res.status(204).end();
});

export const search = asyncHandler(async (req, res) => {
  await recordSearch({
    query: req.body?.query,
    resultsCount: req.body?.resultsCount,
    visitorKey: req.body?.visitor,
    userId: req.user?._id ?? null,
  });
  res.status(204).end();
});

export const popular = asyncHandler(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ success: true, data: await popularSearches() });
});

export const recent = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ success: true, data: await recentSearches({ userId: req.user?._id ?? null, visitorKey: req.query.visitor }) });
});

export const clearRecent = asyncHandler(async (req, res) => {
  await clearSearches({ userId: req.user?._id ?? null, visitorKey: req.query.visitor });
  res.status(204).end();
});