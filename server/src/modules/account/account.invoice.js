import rateLimit from 'express-rate-limit';
import { Order } from '../../models/Order.js';
import { renderInvoicePdf } from '../../services/invoicePdf.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

// Every invoice starts a headless browser, so one customer cannot ask for many at once.
export const invoiceLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => String(req.user?._id ?? 'anonymous'),
  message: { success: false, message: 'Too many invoice downloads. Please wait a minute and try again.' },
});

/** GET /api/account/orders/:id/invoice: the PDF of one of the signed-in customer's own orders. */
export const downloadInvoice = asyncHandler(async (req, res) => {
  // Someone else's order looks exactly like an order that does not exist.
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).select('_id').lean();
  if (!order) throw ApiError.notFound('Order not found');

  const { buffer, filename } = await renderInvoicePdf(order._id);

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': buffer.length,
    'Cache-Control': 'private, no-store',
  });
  res.send(buffer);
});
