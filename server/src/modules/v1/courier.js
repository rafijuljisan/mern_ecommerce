import { Order } from '../../models/Order.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ucfirst } from '../../utils/text.js';
import { bookingOptions, bookShipment, carrybeeAreas, carrybeeCities, carrybeeZones, syncOrder } from '../../services/courierBooking.js';
import { createReturnRequest, syncReturnRequest } from '../../services/returnRequests.js';
import { buildOrderResource, respond } from './orders.js';

/** One call that powers the whole booking screen. */
export const options = asyncHandler(async (req, res) => {
  res.json({ data: await bookingOptions(req.order.toObject()) });
});

export const book = asyncHandler(async (req, res) => {
  const booked = await bookShipment(req.order._id, req.body, req.user);
  res.json({
    data: await buildOrderResource(req.order._id, req.user),
    message: `${ucfirst(booked.courier)} booked. Tracking: ${booked.trackingNumber}`,
  });
});

export const sync = asyncHandler(async (req, res) => {
  const result = await syncOrder(req.order._id);
  res.json({
    data: await buildOrderResource(req.order._id, req.user),
    message: `Courier status synced: ${result.courierStatus}`,
    meta: { order_status_changed_to: result.changedTo },
  });
});

/* ---------------------- Carrybee cascading pickers (lazy) ---------------------- */

export const carrybeeCitiesList = asyncHandler(async (_req, res) => {
  res.json({ data: await carrybeeCities() });
});

export const carrybeeZonesList = asyncHandler(async (req, res) => {
  res.json({ data: await carrybeeZones(Number(req.params.cityId)) });
});

export const carrybeeAreasList = asyncHandler(async (req, res) => {
  res.json({ data: await carrybeeAreas(Number(req.params.cityId), Number(req.params.zoneId)) });
});

/* ---------------------------- Steadfast return requests ---------------------------- */

export const requestReturn = asyncHandler(async (req, res) => {
  const reason = String(req.body.reason ?? '').trim();

  try {
    await createReturnRequest(req.order.toObject(), reason !== '' ? reason : null, req.user._id);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Steadfast return request failed (API)', req.order.numericId, err);
    throw new ApiError(422, `Return request failed: ${err.message}`);
  }
  await respond(res, req.order, req.user);
});

export const syncReturn = asyncHandler(async (req, res) => {
  let request;
  try {
    request = await syncReturnRequest(req.order.toObject(), req.user._id);
  } catch (err) {
    console.warn('Steadfast return request sync failed (API)', req.order.numericId, err.message);
    throw new ApiError(422, `Could not fetch the return request: ${err.message}`);
  }
  if (!request) throw new ApiError(404, 'No return request found for this parcel on Steadfast.');

  await respond(res, req.order, req.user);
});