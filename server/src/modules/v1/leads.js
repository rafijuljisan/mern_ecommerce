import { IncompleteOrder } from '../../models/IncompleteOrder.js';
import { Product } from '../../models/Product.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { CALL_STATUSES } from '../../config/incompleteOrder.js';
import { loadByNumericId } from './ids.js';
import { paginate } from './paginate.js';
import { incompleteOrderResource } from './resources.js';

/** Route model binding: /incomplete-orders/{incompleteOrder} with an integer id. */
export const bindLead = async (req, _res, next, raw) => {
  try {
    req.lead = await loadByNumericId(IncompleteOrder, raw);
    next();
  } catch (err) {
    next(err);
  }
};

/** Cart snapshots keep Mongo product ids; the app wants the integer ids. */
async function productIdMap(leads) {
  const ids = [
    ...new Set(
      leads.flatMap((l) => (l.cartSnapshot ?? []).map((i) => i?.productId).filter((v) => typeof v === 'string' && /^[a-f\d]{24}$/i.test(v)))
    ),
  ];
  if (!ids.length) return new Map();
  const rows = await Product.find({ _id: { $in: ids } }).select('numericId').lean();
  return new Map(rows.map((r) => [String(r._id), r.numericId ?? null]));
}

const withZone = (query) => query.populate('shippingZone', 'numericId name');

async function present(lead) {
  const full = await withZone(IncompleteOrder.findById(lead._id)).lean();
  return incompleteOrderResource(full, await productIdMap([full]));
}

export const index = asyncHandler(async (req, res) => {
  const perPage = req.query.per_page ?? 15;
  const page = req.query.page ?? 1;

  const filter = { status: { $ne: 'recovered' } };
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { phone: rx }];
  }

  const [rows, total] = await Promise.all([
    withZone(IncompleteOrder.find(filter).sort({ lastActivityAt: -1, _id: -1 }).skip((page - 1) * perPage).limit(perPage)).lean(),
    IncompleteOrder.countDocuments(filter),
  ]);
  const products = await productIdMap(rows);

  res.json(paginate({ req, items: rows.map((l) => incompleteOrderResource(l, products)), page, perPage, total }));
});

export const updateCallStatus = asyncHandler(async (req, res) => {
  const lead = req.lead;
  const status = req.body.status;

  if ((lead.callStatus ?? 'not_called') !== status) {
    lead.callStatus = status;
    lead.callStatusUpdatedAt = new Date();
    lead.callStatusUpdatedBy = req.user._id;
    // Only real contact attempts (calls, message sends) bump the counter.
    if (CALL_STATUSES[status].attempt) lead.attempts = (lead.attempts ?? 0) + 1;
    await lead.save();
  }
  res.json({ data: await present(lead) });
});

export const markAbandoned = asyncHandler(async (req, res) => {
  req.lead.status = 'abandoned';
  await req.lead.save();
  res.json({ message: 'Marked as abandoned.' });
});

export const destroy = asyncHandler(async (req, res) => {
  await req.lead.deleteOne();
  res.json({ message: 'Incomplete order removed.' });
});
