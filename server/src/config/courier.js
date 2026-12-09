/** Couriers the mobile app can book (CourierBookingService::SUPPORTED_COURIERS). */
export const SUPPORTED_COURIERS = ['steadfast', 'carrybee'];

export const CARRYBEE_MIN_GRAMS = 1;
export const CARRYBEE_MAX_GRAMS = 25000;

/** Order statuses in which Steadfast still accepts a return request. */
export const RETURNABLE_STATUSES = ['processing', 'shipped', 'assigned_for_delivery'];

export const isSteadfastParcel = (order) => order.courier === 'steadfast' && Boolean(order.consignmentId);

export const canRequestReturn = (order) => isSteadfastParcel(order) && RETURNABLE_STATUSES.includes(order.status);