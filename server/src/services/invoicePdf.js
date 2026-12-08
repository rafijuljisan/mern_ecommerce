import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { formatMoney, ucfirst } from '../utils/text.js';
import { esc, FONT_STACK, fontFaceCss, htmlToPdf } from './pdf.js';
import { getSetting } from './settingsService.js';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.svg': 'image/svg+xml' };
const PAYMENT = { cod: 'Cash on Delivery', bkash: 'bKash', nagad: 'Nagad', card: 'Card' };
const BADGE = { delivered: 'delivered', completed: 'delivered', pending: 'pending', processing: 'processing', shipped: 'shipped', cancelled: 'cancelled', returned: 'cancelled' };

const dateFormat = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Dhaka', month: 'short', day: 'numeric', year: 'numeric' });

/** store_logo: an absolute URL, or a file under the uploads folder (inlined so the PDF needs no network). */
async function logoSource(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;

  const root = path.resolve(env.UPLOAD_DIR);
  const file = path.resolve(root, raw.replace(/^\/?(uploads|storage)\//, ''));
  const mime = MIME[path.extname(file).toLowerCase()];
  if (!mime || !file.startsWith(root + path.sep)) return null;

  try {
    return `data:${mime};base64,${(await fs.readFile(file)).toString('base64')}`;
  } catch {
    return null;
  }
}

const CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: ${FONT_STACK}; font-size: 10pt; color: #374151; background: #fff; line-height: 1.5; }
  table { border-collapse: collapse; width: 100%; }
  th, td { vertical-align: top; }
  .text-gray-500 { color: #6b7280; } .text-gray-800 { color: #1f2937; } .text-red-500 { color: #ef4444; } .text-purple-600 { color: #7c3aed; }
  .font-bold { font-weight: bold; } .text-sm { font-size: 9pt; } .text-xs { font-size: 8pt; }
  .center { text-align: center; } .right { text-align: right; }
  .invoice-title { font-size: 22pt; font-weight: bold; color: #111827; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px; }
  .badge { display: inline-block; padding: 3px 12px; border-radius: 12px; font-size: 8.5pt; font-weight: bold; text-transform: uppercase; color: #fff; }
  .badge-delivered { background: #10b981; } .badge-pending { background: #f59e0b; } .badge-processing { background: #3b82f6; }
  .badge-shipped { background: #8b5cf6; } .badge-cancelled { background: #ef4444; }
  .badge-purple { background: #ede9fe; color: #7c3aed; }
  .store-info { text-align: right; font-size: 9pt; color: #6b7280; line-height: 1.4; }
  .logo-img { max-height: 36px; margin-bottom: 6px; }
  hr.divider { border: 0; border-bottom: 1px solid #e5e7eb; margin: 20px 0; }
  .meta-label { font-size: 8.5pt; font-weight: bold; color: #6b7280; text-transform: uppercase; margin-bottom: 4px; letter-spacing: .5px; }
  .meta-value { font-size: 10pt; color: #1f2937; }
  .items-table { margin-top: 20px; border: 1px solid #e5e7eb; border-radius: 6px; }
  .items-table th { background: #f9fafb; color: #6b7280; font-size: 8pt; text-transform: uppercase; padding: 12px 15px; border-bottom: 1px solid #e5e7eb; }
  .items-table td { padding: 12px 15px; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
  .items-table tbody tr:last-child td { border-bottom: none; }
  .variant { font-size: 8pt; color: #6b7280; }
  .summary-box { background: #f3f4f6; border-radius: 8px; padding: 20px; margin-top: 20px; }
  .summary-value { font-size: 11pt; color: #4b5563; font-weight: bold; margin-top: 5px; }
  .tracking-wrapper { background: #f3f4f6; border-radius: 8px; padding: 15px; margin-top: 20px; }
  .tracking-title { font-size: 11pt; font-weight: bold; color: #111827; margin-bottom: 12px; }
  .tracking-grid { border-collapse: separate; border-spacing: 12px; margin: -12px; width: calc(100% + 24px); }
  .tracking-grid td { background: #fff; border: 1px solid #e5e7eb; border-radius: 6px; padding: 12px; width: 25%; }
  .watermark { position: fixed; top: 38%; left: 0; right: 0; text-align: center; font-size: 110pt; font-weight: bold; color: rgba(239, 68, 68, .08); transform: rotate(-45deg); z-index: 0; }
`;

function invoiceHtml({ order, store, logo, invoiceNo }) {
  const cur = store.currency;
  const subtotal = Number(order.subtotal);
  const shipping = Number(order.shippingCost);
  const total = Number(order.total);
  // Same derivation as the order page: subtotal + shipping - total.
  const discount = Math.max(0, subtotal + shipping - total);

  const customerName = order.user?.name ?? order.customerName;
  const customerPhone = order.user?.phone ?? order.customerPhone;
  const unpaid = !['paid', 'completed'].includes(order.paymentStatus ?? '');

  const rows = (order.items ?? [])
    .map(
      (item, i) => `
      <tr>
        <td class="text-gray-500">${i + 1}</td>
        <td><span class="font-bold text-gray-800">${esc(item.productName)}</span>${item.variantName ? `<br><span class="variant">${esc(item.variantName)}</span>` : ''}</td>
        <td class="center font-bold text-gray-800">${item.quantity}</td>
        <td class="right text-gray-800">${esc(cur)}${formatMoney(item.unitPrice)}</td>
        <td class="right font-bold text-red-500">${esc(cur)}${formatMoney(item.subtotal)}</td>
      </tr>`
    )
    .join('');

  const tracking =
    order.trackingNumber || order.courier
      ? `
    <div class="tracking-wrapper">
      <div class="tracking-title">Delivery &amp; Tracking</div>
      <table class="tracking-grid"><tr>
        <td><div class="text-gray-500 text-xs">Tracking ID</div><div class="text-purple-600 font-bold text-sm" style="word-break: break-all;">${esc(order.trackingNumber ?? 'N/A')}</div></td>
        <td><div class="text-gray-500 text-xs">Tracking Status</div><div><span class="badge badge-purple" style="margin-top: 4px;">${esc(ucfirst(order.courierStatus ?? order.status))}</span></div></td>
        <td><div class="text-gray-500 text-xs">Delivery Partner</div><div class="font-bold text-sm text-gray-800">${esc(ucfirst(order.courier ?? 'Standard'))}</div></td>
        <td><div class="text-gray-500 text-xs">Last Updated At</div><div class="font-bold text-sm text-gray-800">${dateFormat.format(order.updatedAt)}</div></td>
      </tr></table>
    </div>`
      : '';

  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${fontFaceCss()}${CSS}</style></head><body>
    ${unpaid ? '<div class="watermark">UNPAID</div>' : ''}

    <table><tr>
      <td style="width: 50%;">
        <div class="invoice-title">Invoice</div>
        <div style="font-size: 9pt; color: #6b7280; font-weight: bold;">STATUS <span class="badge badge-${BADGE[String(order.status ?? '').toLowerCase()] ?? 'pending'}">${esc(ucfirst(order.status ?? 'pending'))}</span></div>
      </td>
      <td style="width: 50%;" class="store-info">
        ${logo ? `<img src="${esc(logo)}" alt="${esc(store.name)}" class="logo-img"><br>` : `<div style="font-size: 16pt; font-weight: bold; color: #10b981; margin-bottom: 6px;">${esc(store.name)}</div>`}
        ${store.address ? `<div>${esc(store.address)}</div>` : ''}
        ${store.phone ? `<div>${esc(store.phone)}</div>` : ''}
        ${store.email ? `<div>${esc(store.email)}</div>` : ''}
        <div>${esc(env.storefrontUrl)}</div>
      </td>
    </tr></table>

    <hr class="divider">

    <table><tr>
      <td style="width: 25%;"><div class="meta-label">Date</div><div class="meta-value">${dateFormat.format(order.createdAt)}</div></td>
      <td style="width: 25%;"><div class="meta-label">Invoice No</div><div class="meta-value">#${esc(invoiceNo)}</div></td>
      <td style="width: 50%;" class="right">
        <div class="meta-label">Invoice To</div>
        <div class="meta-value font-bold">${esc(customerName)}</div>
        <div style="font-size: 9pt; color: #6b7280; margin-top: 2px;">
          ${customerPhone ? `${esc(customerPhone)}<br>` : ''}
          ${order.shippingAddress ? `${esc(order.shippingAddress)}<br>${esc(order.city ?? '')}${order.postalCode ? ` - ${esc(order.postalCode)}` : ''}` : ''}
        </div>
      </td>
    </tr></table>

    <table class="items-table">
      <thead><tr>
        <th style="text-align: left; width: 8%;">SR.</th>
        <th style="text-align: left; width: 47%;">Product Title</th>
        <th class="center" style="width: 15%;">Quantity</th>
        <th class="right" style="width: 15%;">Item Price</th>
        <th class="right" style="width: 15%;">Amount</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="summary-box"><table><tr>
      <td style="width: 25%;"><div class="meta-label">Payment Method</div><div class="summary-value">${esc(PAYMENT[order.paymentMethod] ?? ucfirst(order.paymentMethod ?? 'Cash'))}</div></td>
      <td style="width: 25%;"><div class="meta-label">Shipping Cost</div><div class="summary-value">${esc(cur)}${formatMoney(shipping)}</div></td>
      <td style="width: 25%;"><div class="meta-label">Discount</div><div class="summary-value">${esc(cur)}${formatMoney(discount)}</div></td>
      <td style="width: 25%;"><div class="meta-label">Total Amount</div><div class="summary-value text-red-500" style="font-size: 14pt;">${esc(cur)}${formatMoney(total)}</div></td>
    </tr></table></div>

    ${tracking}
  </body></html>`;
}

/** @returns {Promise<{buffer: Buffer, filename: string}>} */
export async function renderInvoicePdf(orderId) {
  const order = await Order.findById(orderId).populate('user', 'name phone').lean();
  if (!order) throw ApiError.notFound('Order not found');

  const [name, email, phone, address, currency, logoSetting] = await Promise.all([
    getSetting('store_name', ''),
    getSetting('store_email', ''),
    getSetting('store_phone', ''),
    getSetting('store_address', ''),
    getSetting('store_currency', '৳'),
    getSetting('store_logo', ''),
  ]);

  const store = { name: name || 'LikeyShop', email, phone, address, currency: currency || '৳' };
  const invoiceNo = order.orderNumber ?? String(order.numericId);

  const buffer = await htmlToPdf(invoiceHtml({ order, store, logo: await logoSource(logoSetting), invoiceNo }), {
    format: 'A4',
    margin: { top: '10mm', bottom: '10mm', left: '12mm', right: '12mm' },
  });

  return { buffer, filename: `invoice-${invoiceNo.replace(/[^A-Za-z0-9._-]/g, '_')}.pdf` };
}