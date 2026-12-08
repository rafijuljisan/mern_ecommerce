import { renderInvoicePdf } from '../../services/invoicePdf.js';
import { renderLabelsPdf } from '../../services/labelPdf.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

function sendPdf(res, { buffer, filename }, disposition) {
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${disposition}; filename="${filename}"`,
    'Content-Length': String(buffer.length),
  });
  res.send(buffer);
}

/** GET /orders/:order/invoice */
export const invoice = asyncHandler(async (req, res) => {
  sendPdf(res, await renderInvoicePdf(req.order._id), 'attachment');
});

/** POST /orders/labels  { ids: [..], size?: '2x3' | '3x3' } */
export const labels = asyncHandler(async (req, res) => {
  const result = await renderLabelsPdf(req.body.ids, req.body.size ?? '2x3');
  if (!result) throw new ApiError(404, 'No matching orders found.');
  sendPdf(res, result, 'inline');
});