import { Order } from '../../models/Order.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { createPickupRequest, isConfigured, overview, summary } from '../../services/steadfastPickup.js';

async function payload(user) {
  const status = await overview();
  return {
    ...status,
    can_request: Boolean(user.can('orders.edit')),
    configured: await isConfigured(),
    prefill_qty: status.waiting > 0 ? status.waiting : null,
    summary: await summary(),
  };
}

export const status = asyncHandler(async (req, res) => {
  res.json({ data: await payload(req.user) });
});

export const requestPickup = asyncHandler(async (req, res) => {
  let result;
  try {
    result = await createPickupRequest(req.body.quantity ?? null, req.body.note ?? null, req.user._id);
  } catch (err) {
    if (err instanceof ApiError) return res.status(err.statusCode).json({ message: err.message });
    console.error('Steadfast pickup request failed (API)', err);
    return res.status(502).json({ message: `Pickup request failed: ${err.message}` });
  }

  return res.status(201).json({
    message: result.already_pending
      ? 'A pickup request is already pending for this address. A rider is on the way.'
      : 'Pickup requested. A rider will usually arrive within 24 hours.',
    data: await payload(req.user),
    meta: { already_pending: result.already_pending },
  });
});