import { Product } from '../../models/Product.js';
import { ShippingZone } from '../../models/ShippingZone.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { escapeRegex } from '../../utils/escapeRegex.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';
import { imageUrls } from '../../services/imageService.js';
import { adminOrderSchema } from '../orders/orders.create.schema.js';
import { createAdminOrder, PAYMENT_LABELS, quoteShipping } from '../orders/orders.create.service.js';
import { effectivePrice } from '../products/pricing.js';
import { buildOrderResource } from './orders.js';
import { fieldError } from './errors.js';
import { objectIdsFor } from './ids.js';

/** camelCase field path from the shared validator -> the snake_case name the app sends. */
const snake = (path) => path.replace(/([A-Z])/g, (c) => `_${c.toLowerCase()}`);

/** Integer product / zone ids -> Mongo ids, with Laravel's "exists" errors. */
async function resolveIds(body) {
  const items = Array.isArray(body.items) ? body.items : [];
  const productIds = await objectIdsFor(Product, items.map((i) => (i?.product_id == null ? null : Number(i.product_id))));
  const zoneIds = body.zone_id != null && body.zone_id !== '' ? await objectIdsFor(ShippingZone, [Number(body.zone_id)]) : new Map();

  const errors = [];
  if (body.zone_id != null && body.zone_id !== '' && !zoneIds.has(Number(body.zone_id))) {
    errors.push({ field: 'zone_id', message: 'The selected zone id is invalid.' });
  }
  items.forEach((item, index) => {
    if (item?.product_id != null && item.product_id !== '' && !productIds.has(Number(item.product_id))) {
      errors.push({ field: `items.${index}.product_id`, message: `The selected items.${index}.product_id is invalid.` });
    }
  });

  return { items, productIds, zoneIds, errors };
}

/** snake_case mobile payload -> the shared admin-order input (validated by the same rules as the web admin). */
export async function toOrderInput(body) {
  const { items, productIds, zoneIds, errors } = await resolveIds(body ?? {});
  if (errors.length) throw new ApiError(422, 'The given data was invalid.', errors);

  const parsed = adminOrderSchema.body.safeParse({
    name: body.name,
    phone: body.phone,
    email: body.email,
    address: body.address,
    city: body.city,
    postal: body.postal,
    notes: body.notes,
    zoneId: body.zone_id != null && body.zone_id !== '' ? String(zoneIds.get(Number(body.zone_id))) : null,
    paymentMethod: body.payment_method,
    trafficSource: body.traffic_source,
    shippingCost: body.shipping_cost,
    discount: body.discount,
    items: items.map((i) => ({
      productId: i?.product_id != null && i.product_id !== '' ? String(productIds.get(Number(i.product_id))) : null,
      name: i?.name,
      variant: i?.variant,
      price: i?.price,
      quantity: i?.quantity,
    })),
  });

  if (!parsed.success) {
    throw new ApiError(
      422,
      'The given data was invalid.',
      parsed.error.issues.map((issue) => ({ field: snake(issue.path.join('.')), message: issue.message }))
    );
  }
  return parsed.data;
}

async function create(req, res, incomplete) {
  const input = await toOrderInput(req.body);

  let result;
  try {
    result = await createAdminOrder(input, incomplete ? incomplete._id : null, req.user);
  } catch (err) {
    if (err instanceof ApiError) throw err; // e.g. "already converted" (409)
    console.error('API admin order creation failed', err);
    throw new ApiError(422, `Could not create the order: ${err.message}`);
  }

  res.status(201).json({
    data: await buildOrderResource(result.orderId, req.user),
    meta: { message: result.message, warnings: result.warnings, purchase_sent: result.purchaseSent },
  });
}

export const store = asyncHandler((req, res) => create(req, res, null));

export const confirmIncomplete = asyncHandler(async (req, res) => {
  if (req.lead.status === 'recovered') throw new ApiError(409, 'This incomplete order was already converted into an order.');
  await create(req, res, req.lead);
});

export const options = asyncHandler(async (_req, res) => {
  const zones = await ShippingZone.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  res.json({
    zones: zones.map((z) => ({
      id: z.numericId,
      name: z.name,
      base_charge: z.baseCharge,
      per_kg_charge: z.perKgCharge,
      free_above: z.freeAbove ?? null,
    })),
    default_zone_id: zones[0]?.numericId ?? null,
    payment_methods: PAYMENT_METHODS.map((key) => ({ key, label: PAYMENT_LABELS[key] })),
  });
});

export const products = asyncHandler(async (req, res) => {
  const term = String(req.query.q ?? '').trim();
  const rows = await Product.find({ isActive: true, ...(term ? { name: new RegExp(escapeRegex(term), 'i') } : {}) })
    .sort({ name: 1 })
    .limit(30)
    .select('numericId name flash discountPrice basePrice isFreeShipping images')
    .lean();

  res.json({
    data: rows.map((p) => {
      const primary = [...(p.images ?? [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).find((i) => i.isPrimary) ?? p.images?.[0];
      return {
        id: p.numericId,
        name: p.name,
        price: effectivePrice(p),
        is_free_shipping: Boolean(p.isFreeShipping),
        image_url: imageUrls(primary?.file)?.thumb ?? null,
      };
    }),
  });
});

export const shippingQuote = asyncHandler(async (req, res) => {
  const body = req.body;
  const { items, productIds, zoneIds, errors } = await resolveIds(body);
  if (errors.length) throw new ApiError(422, 'The given data was invalid.', errors);

  const zoneId = zoneIds.get(Number(body.zone_id));
  if (!zoneId) throw fieldError('zone_id', 'The selected zone id is invalid.');

  const shippingCost = await quoteShipping(
    String(zoneId),
    items.map((i) => ({
      productId: i?.product_id != null && i.product_id !== '' ? String(productIds.get(Number(i.product_id))) : null,
      price: Number(i?.price ?? 0),
      quantity: Number(i?.quantity ?? 1),
    }))
  );
  res.json({ shipping_cost: shippingCost });
});

