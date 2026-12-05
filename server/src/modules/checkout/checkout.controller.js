import { asyncHandler } from '../../utils/asyncHandler.js';
import { ApiError } from '../../utils/ApiError.js';
import { markRecovered } from '../../services/incompleteOrders.js';
import { captureLead, requestContext } from '../incomplete/incomplete.capture.js';
import { PAYMENT_METHODS } from '../../config/orderStatus.js';
import { getCheckoutFields } from './checkout.config.js';
import { parseCheckout } from './checkout.schema.js';
import { checkoutOptions, getOrderForSuccess, placeOrder } from './checkout.service.js';

export const options = asyncHandler(async (_req, res) => {
  const data = await checkoutOptions(await getCheckoutFields());
  res.json({ success: true, data: { ...data, paymentMethods: PAYMENT_METHODS } });
});

export const place = asyncHandler(async (req, res) => {
  // Honeypot: real users never see this field. A bot gets a believable success and nothing is saved.
  if (req.body?.hpWebsite) {
    console.warn('Honeypot triggered on checkout; order silently dropped.', { ip: req.ip });
    return res.status(201).json({ success: true, data: { order: null, accessToken: null } });
  }

  const fields = await getCheckoutFields();

  try {
    const input = parseCheckout(req.body, fields);

    const result = await placeOrder(input, {
      fields,
      ip: req.ip,
      userAgent: req.get('user-agent'),
      referer: req.get('referer'),
      user: req.user,
    });

    // The customer ordered, so the abandoned-checkout lead is done.
    if (result.order) await markRecovered(input.phone).catch(() => {});

    return res.status(201).json({ success: true, data: result });
  } catch (err) {
    // A failed attempt is still a lead worth a phone call: keep it with the reason.
    if (err instanceof ApiError && err.statusCode === 422) {
      const first = err.errors?.[0];
      const guardField = first && ['name', 'address'].includes(first.field) && err.message !== 'Validation failed';
      const reason = guardField
        ? `Fraud guard (${first.field}): ${err.message}`
        : `Validation failed: ${first?.message ?? err.message}`;
      await captureLead(req.body, requestContext(req), reason.slice(0, 500));
    }
    throw err;
  }
});

export const success = asyncHandler(async (req, res) => {
  const token = req.get('x-order-token') ?? req.query.token;
  res.json({ success: true, data: await getOrderForSuccess(req.params.id, { token, user: req.user }) });
});