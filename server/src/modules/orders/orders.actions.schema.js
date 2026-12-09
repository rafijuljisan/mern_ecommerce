import { z } from 'zod';
import { PAYMENT_STATUSES } from '../../config/orderStatus.js';
import { SOURCES } from '../../services/trafficSource.js';
import { objectId } from '../../validators/common.js';

const blank = (value) => (value === '' || value === null ? undefined : value);
const optionalText = (max) => z.preprocess(blank, z.string().trim().max(max).optional());

export const paymentStatusSchema = {
  body: z.object({ status: z.enum(PAYMENT_STATUSES) }),
};

export const customerSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(255),
    email: z.preprocess(blank, z.string().trim().email('Enter a valid email address').max(255).optional()),
    phone: optionalText(20),
    address: z.string().trim().min(1, 'Address is required').max(255),
    city: optionalText(100),
    postal: optionalText(100),
    notes: optionalText(500), // delivery note
  }),
};

export const trackingSchema = {
  body: z.object({
    trackingNumber: optionalText(100),
    trackingUrl: z.preprocess(blank, z.string().trim().url('Enter a valid URL').max(500).optional()),
  }),
};

export const trafficSourceSchema = {
  body: z.object({ source: z.enum(Object.keys(SOURCES)) }),
};

export const directDeliverySchema = {
  body: z.object({ note: optionalText(200) }),
};

export const cancelCarrybeeSchema = {
  body: z.object({ reason: optionalText(200) }),
};

export const updateItemsSchema = {
  body: z.object({
    items: z
      .array(
        z.object({
          id: objectId,
          quantity: z.coerce.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1').max(9999),
          unitPrice: z.coerce.number().min(0, 'Price cannot be negative').max(9_999_999),
        })
      )
      .min(1, 'There are no items to save'),
  }),
};