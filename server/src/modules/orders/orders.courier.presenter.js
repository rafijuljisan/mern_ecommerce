/** Converts the (mobile-app shaped) courier payloads into the camelCase shape of the web admin. */

export function mapBookingOptions(data) {
  return {
    booked: data.booked,
    courier: data.courier
      ? {
          name: data.courier.name,
          consignmentId: data.courier.consignment_id,
          trackingNumber: data.courier.tracking_number,
          trackingUrl: data.courier.tracking_url,
          status: data.courier.status,
          latestTracking: data.courier.latest_tracking,
        }
      : null,
    couriers: data.couriers,
    destination: {
      name: data.destination.name,
      phone: data.destination.phone,
      address: data.destination.address,
      payment: data.destination.payment,
      codAmount: data.destination.cod_amount,
    },
    suggestedWeightGrams: data.suggested_weight_grams,
    weightMissing: data.weight_missing,
    limits: {
      weightMinGrams: data.limits.weight_min_grams,
      weightMaxGrams: data.limits.weight_max_grams,
    },
    steadfast: data.steadfast
      ? { usingFallback: data.steadfast.using_fallback, districts: data.steadfast.districts }
      : null,
    carrybee: data.carrybee
      ? {
          stores: data.carrybee.stores.map((store) => ({ id: String(store.store_id), name: store.name })),
          defaultStoreId: data.carrybee.default_store_id ? String(data.carrybee.default_store_id) : null,
          cities: data.carrybee.cities,
          deliveryTypes: data.carrybee.delivery_types,
        }
      : null,
    warnings: data.warnings,
  };
}

export function mapReturnRequest(request) {
  if (!request) return null;

  return {
    id: request.id ?? null,
    status: String(request.status ?? '').toLowerCase() || null,
    reason: request.reason ?? null,
    createdAt: request.created_at ?? null,
  };
}

export function mapPickup(data) {
  return {
    state: data.state,
    waiting: data.waiting,
    requestedToday: data.requested_today,
    requestedAfterNine: data.requested_after_nine,
    lastRequestedAt: data.last_requested_at,
    lastPickupId: data.last_pickup_id,
    lastEstimatedQty: data.last_estimated_qty,
    canRequest: data.can_request,
    configured: data.configured,
    prefillQty: data.prefill_qty,
    summary: data.summary,
  };
}