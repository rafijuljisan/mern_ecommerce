/**
 * Guesses the traffic source of old orders (port of `orders:backfill-traffic-source`).
 *   npm run traffic:backfill -- --dry-run     show the result without saving
 *   npm run traffic:backfill                  save it
 * Evidence used, in this order: the landing URL (UTMs / click ids / in-app browser), ttclid, fbc.
 * Orders with no evidence stay "Unknown". Safe to re-run: only orders without a source are touched.
 * bulkWrite skips the model hooks on purpose, so the Activity Log is not flooded.
 */
import { connectDB, disconnectDB } from '../config/db.js';
import { Order } from '../models/Order.js';
import { rank, sourceLabel, touchFromUrl } from '../services/trafficSource.js';

const dryRun = process.argv.includes('--dry-run');
const BATCH = 500;

function resolve(order) {
  if (order.salesChannel === 'manual') return { trafficSource: 'manual_other' };

  const touch = order.landingUrl ? touchFromUrl(order.landingUrl, order.userAgent ?? '') : null;
  const level = touch ? rank(touch) : 0;

  let source = null;
  if (level === 2) source = touch.source;
  else if (order.ttclid) source = 'tiktok_ads';
  else if (order.fbc) source = 'facebook_ads';
  else if (level === 1) source = touch.source;

  if (!source) return null;

  const fields = {
    utmSource: touch?.utm_source,
    utmMedium: touch?.utm_medium,
    utmCampaign: touch?.utm_campaign,
    utmTerm: touch?.utm_term,
    utmContent: touch?.utm_content,
    utmId: touch?.utm_id,
    fbclid: touch?.fbclid,
    gclid: touch?.gclid,
  };

  // Only fill what the URL really contained.
  return { trafficSource: source, ...Object.fromEntries(Object.entries(fields).filter(([, value]) => value)) };
}

async function run() {
  await connectDB();

  const tally = new Map();
  let skipped = 0;
  let batch = [];

  const flush = async () => {
    if (!batch.length || dryRun) {
      batch = [];
      return;
    }
    await Order.bulkWrite(batch);
    batch = [];
  };

  // `trafficSource: null` matches both null and missing.
  const cursor = Order.find({ trafficSource: null }).select('salesChannel landingUrl userAgent ttclid fbc').lean().cursor();

  for await (const order of cursor) {
    const columns = resolve(order);
    if (!columns) {
      skipped += 1;
      continue;
    }

    tally.set(columns.trafficSource, (tally.get(columns.trafficSource) ?? 0) + 1);
    batch.push({ updateOne: { filter: { _id: order._id, trafficSource: null }, update: { $set: columns } } });
    if (batch.length >= BATCH) await flush();
  }
  await flush();

  for (const [key, count] of [...tally.entries()].sort()) console.log(`${sourceLabel(key).padEnd(28)}${count}`);
  console.log(`${dryRun ? '[dry run] ' : ''}Done. Left as "Unknown" (no evidence): ${skipped}`);

  await disconnectDB();
}

run().catch(async (err) => {
  console.error(err);
  await disconnectDB().catch(() => {});
  process.exit(1);
});