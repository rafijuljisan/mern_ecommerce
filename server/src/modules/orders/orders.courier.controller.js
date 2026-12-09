import { canRequestReturn } from '../../config/courier.js';
import { Order } from '../../models/Order.js';
import { createPickupRequest, isConfigured, overview, summary } from '../../services/steadfastPickup.js';
import { bookingOptions, bookShipment, carrybeeAreas, carrybeeCities, carrybeeZones, syncOrder } from '../../services/courierBooking.js';
import { createReturnRequest, currentReturnRequest, syncReturnRequest } from '../../services/returnRequests.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { ucfirst } from '../../utils/text.js';
import { getDetail } from './orders.service.js';
import { mapBookingOptions, mapPickup, mapReturnRequest } from './orders.courier.presenter.js';

const camel = (text) => String(text).replace(/_([a-z])/g, (_, char) => char.toUpperCase());

/** The services report field errors in snake_case (thana_name); the web form uses camelCase. */
function remapFieldErrors(err) {
  if (err instanceof ApiError && Array.isArray(err.errors)) {
    return new ApiError(
      err.statusCode,
      err.message,
      err.errors.map((item) => ({ ...item, field: camel(item.field) }))
    );
  }
  return err;
}

async function loadOrder(id) {
  const order = await Order.findById(id).lean();
  if (!order) throw ApiError.notFound('Order not found');
  return order;
}

/* --------------------------------- booking screen --------------------------------- */

export const options = asyncHandler(async (req, res) => {
  const order = await loadOrder(req.params.id);
  const data = mapBookingOptions(await bookingOptions(order));

  if (order.courier) {
    data.returnRequest = mapReturnRequest(await currentReturnRequest(order));
    data.canRequestReturn = canRequestReturn(order);
  } else {
    data.returnRequest = null;
    data.canRequestReturn = false;
  }

  res.json({ success: true, data });
});

export const book = asyncHandler(async (req, res) => {
  const body = req.body;

  const input = {
    courier: body.courier,
    district_name: body.districtName,
    thana_name: body.thanaName,
    city_id: body.cityId,
    zone_id: body.zoneId,
    area_id: body.areaId,
    store_id: body.storeId,
    delivery_type: body.deliveryType ?? 1,
    weight_grams: body.weightGrams,
  };

  let booked;
  try {
    booked = await bookShipment(req.params.id, input, req.user);
  } catch (err) {
    throw remapFieldErrors(err);
  }

  res.json({
    success: true,
    data: await getDetail(req.params.id),
    message: `${ucfirst(booked.courier)} booked. Tracking: ${booked.trackingNumber}`,
  });
});

export const sync = asyncHandler(async (req, res) => {
  const result = await syncOrder(req.params.id);

  res.json({
    success: true,
    data: await getDetail(req.params.id),
    message: `Courier status synced: ${result.courierStatus}`,
    meta: { changedTo: result.changedTo },
  });
});

/* ------------------------------ Carrybee cascading pickers ------------------------------ */

export const carrybeeCitiesList = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: await carrybeeCities() });
});

export const carrybeeZonesList = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await carrybeeZones(req.params.cityId) });
});

export const carrybeeAreasList = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await carrybeeAreas(req.params.cityId, req.params.zoneId) });
});

/* ---------------------------------- return requests ---------------------------------- */

export const requestReturn = asyncHandler(async (req, res) => {
  const order = await loadOrder(req.params.id);
  const reason = String(req.body.reason ?? '').trim();

  try {
    await createReturnRequest(order, reason !== '' ? reason : null, req.user._id);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Steadfast return request failed', String(order._id), err);
    throw new ApiError(422, `Return request failed: ${err.message}`);
  }

  res.json({ success: true, data: await getDetail(req.params.id), message: 'Return request sent to Steadfast.' });
});

export const syncReturn = asyncHandler(async (req, res) => {
  const order = await loadOrder(req.params.id);

  let request;
  try {
    request = await syncReturnRequest(order, req.user._id);
  } catch (err) {
    console.warn('Steadfast return request sync failed', String(order._id), err.message);
    throw new ApiError(422, `Could not fetch the return request: ${err.message}`);
  }

  if (!request) throw ApiError.notFound('No return request found for this parcel on Steadfast.');

  res.json({
    success: true,
    data: await getDetail(req.params.id),
    message: `Return request status: ${ucfirst(String(request.status ?? 'unknown'))}`,
  });
});

/* ------------------------------------- pickup ------------------------------------- */

async function pickupPayload(user) {
  const status = await overview();

  return mapPickup({
    ...status,
    can_request: Boolean(user.can('orders.edit')),
    configured: await isConfigured(),
    prefill_qty: status.waiting > 0 ? status.waiting : null,
    summary: await summary(),
  });
}

export const pickupStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await pickupPayload(req.user) });
});

export const requestPickup = asyncHandler(async (req, res) => {
  let result;
  try {
    result = await createPickupRequest(req.body.quantity ?? null, req.body.note ?? null, req.user._id);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Steadfast pickup request failed', err);
    throw new ApiError(502, `Pickup request failed: ${err.message}`);
  }

  res.status(201).json({
    success: true,
    data: await pickupPayload(req.user),
    message: result.already_pending
      ? 'A pickup request is already pending for this address. A rider is on the way.'
      : 'Pickup requested. A rider will usually arrive within 24 hours.',
    meta: { alreadyPending: result.already_pending },
  });
});