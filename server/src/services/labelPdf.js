import QRCode from 'qrcode';
import bwipjs from 'bwip-js';
import { env } from '../config/env.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { formatMoney, limitText } from '../utils/text.js';
import { esc, FONT_STACK, fontFaceCss, htmlToPdf } from './pdf.js';
import { parcelWeightGrams } from './parcelWeight.js';
import { getSetting } from './settingsService.js';

/** Storefront page the label's QR code opens. ASSUMPTION: /track/<orderNumber>; change here if yours differs. */
const trackUrl = (order) => `${env.storefrontUrl}/track/${encodeURIComponent(order.orderNumber ?? order.numericId)}`;

const labelDate = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', year: 'numeric' });

/**
 * Code 128 barcode as an SVG data URI. preserveAspectRatio="none" lets CSS set
 * the exact box (width x bar height) without letterboxing.
 * Returns null when the ID cannot be encoded, so the label still prints without a barcode.
 */
function barcodeDataUri(text) {
  try {
    const svg = bwipjs
      .toSVG({ bcid: 'code128', text, height: 10, includetext: false })
      .replace('<svg ', '<svg preserveAspectRatio="none" ');

    return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  } catch (err) {
    console.warn(`Label barcode skipped for "${text}": ${err.message}`);
    return null;
  }
}

const css = (big) => `
  ${fontFaceCss()}
  @page { size: ${big ? '76.2mm 76.2mm' : '50.8mm 76.2mm'}; margin: 1.5mm 2.5mm; }
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: ${FONT_STACK}; font-size: 7pt; color: #111; }
  /* Fixed height (smaller than the usable page height of 73.2mm) so a label can never spill onto a second blank page.
     Flex column: the body shrinks/clips, the barcode and footer always stay pinned at the bottom. */
  .label { display: flex; flex-direction: column; width: 100%; height: 70mm; overflow: hidden; break-after: page; }
  .label:last-child { break-after: auto; }
  .body { flex: 1 1 auto; min-height: 0; overflow: hidden; }
  .barcode-box { flex: none; text-align: center; padding-top: .6mm; }
  .barcode-box img { display: block; margin: 0 auto; height: 4.5mm; }
  .consignment-text { font-size: ${big ? '10pt' : '9pt'}; font-weight: bold; font-family: monospace; line-height: 1; margin-top: .3mm; }
  .header { border-bottom: 1px solid #111; padding-bottom: .8mm; margin-bottom: 1mm; }
  .header::after { content: ''; display: block; clear: both; }
  .store-name { font-size: 10.5pt; font-weight: bold; line-height: 1.1; }
  .store-contact { font-size: 6pt; color: #444; line-height: 1.1; margin-top: .4mm; }
  .courier-line { margin-top: .8mm; display: flex; align-items: center; gap: 1.5mm; white-space: nowrap; }
  .courier-badge { font-size: 6pt; font-weight: bold; text-transform: uppercase; border: 1px solid #111; padding: .3mm 1mm; }
  .courier-ref { font-size: 6.5pt; font-weight: bold; font-family: monospace; }
  .qr-cell { float: right; width: ${big ? '16mm' : '13mm'}; margin-left: 1mm; text-align: center; }
  .qr-cell img { width: 100%; height: auto; display: block; }
  .section { margin-bottom: .8mm; }
  .section-label { font-size: 5.5pt; text-transform: uppercase; color: #555; font-weight: bold; }
  .customer-name { font-size: ${big ? '10pt' : '8.5pt'}; font-weight: bold; line-height: 1.1; }
  .customer-phone { font-size: ${big ? '9pt' : '8pt'}; font-weight: bold; font-family: monospace; line-height: 1.1; }
  .customer-address { font-size: 6.6pt; line-height: 1.25; height: 8.8mm; overflow: hidden; margin-top: .2mm; }
  .cod-box { border: 1px solid #111; padding: .5mm; text-align: center; margin: 0 0 .8mm 0; }
  .cod-label { font-size: 5.5pt; text-transform: uppercase; font-weight: bold; }
  .cod-amount { font-size: ${big ? '12pt' : '10pt'}; font-weight: bold; line-height: 1.1; }
  table.meta { width: 100%; border-collapse: collapse; margin-top: .3mm; }
  table.meta td { font-size: 6.2pt; padding: .1mm 0; vertical-align: top; line-height: 1.05; }
  table.meta td.k { color: #555; width: 16mm; }
  table.meta td.v { font-weight: bold; }
  .footer { flex: none; border-top: 1px dashed #999; margin-top: .3mm; padding-top: .4mm; font-size: 5.5pt; color: #555; text-align: center; }
`;

function labelHtml({ order, shop, qr, courierRef, big, grams }) {
  const address = limitText([order.shippingAddress, order.city, order.postalCode].filter(Boolean).join(', '), big ? 140 : 100, '...');
  const shopAddress = limitText(shop.address, big ? 100 : 85, '...');
  const pieces = (order.items ?? []).reduce((sum, i) => sum + Number(i.quantity), 0);

  // Barcode width is fitted to the label: each Code 128 symbol is 11 modules (+ start/stop + quiet zone),
  // and a module is kept at or below 0.3mm. Label inner width is the page width minus 2 x 2.5mm margins.
  const consignmentId = String(order.consignmentId ?? '').trim();
  const barcode = consignmentId ? barcodeDataUri(consignmentId) : null;
  const innerW = (big ? 76.2 : 50.8) - 5;
  const barcodeWidthMm = Math.min(innerW - 2, ((consignmentId.length + 3) * 11 + 22) * 0.3).toFixed(1);

  const meta = [
    ['Order No.', order.orderNumber ?? String(order.numericId).padStart(6, '0')],
    ...(order.trackingNumber ? [['Tracking No.', order.trackingNumber]] : []),
    ['Items', `${pieces} pcs · ${(grams / 1000).toFixed(2)} kg`],
  ]
    .map(([k, v]) => `<tr><td class="k">${k}</td><td class="v">${esc(v)}</td></tr>`)
    .join('');

  return `
  <div class="label">
    <div class="body">
    <div class="header">
      <div class="qr-cell"><img src="${qr}" alt="QR"></div>
      <div class="store-name">${esc(shop.name)}</div>
      <div class="store-contact">
        ${shop.phone ? `<div>${esc(shop.phone)}</div>` : ''}
        ${shopAddress ? `<div>${esc(shopAddress)}</div>` : ''}
      </div>
      ${
        order.courier
          ? `<div class="courier-line"><span class="courier-badge">${esc(order.courier)}</span>${courierRef ? `<span class="courier-ref">${esc(courierRef)}</span>` : ''}</div>`
          : ''
      }
    </div>

    <div class="section">
      <div class="section-label">Deliver To</div>
      <div class="customer-name">${esc(order.customerName)}</div>
      <div class="customer-phone">${esc(order.customerPhone || '—')}</div>
      <div class="customer-address">${esc(address || 'No address on file')}</div>
    </div>

    ${order.paymentMethod === 'cod' ? `<div class="cod-box"><div class="cod-label">Cash on Delivery</div><div class="cod-amount">৳${formatMoney(order.total)}</div></div>` : ''}

    <table class="meta">${meta}</table>
    </div>

    ${
      barcode
        ? `<div class="barcode-box"><img src="${barcode}" style="width: ${barcodeWidthMm}mm;" alt="Barcode"><div class="consignment-text">${esc(consignmentId)}</div></div>`
        : ''
    }

    <div class="footer">${labelDate.format(order.createdAt)} — Scan QR to track</div>
  </div>`;
}

/** Courier-specific account reference printed on the label. */
function courierRefOf(order, steadfastMerchant, carrybeeStore) {
  const courier = String(order.courier ?? '').toLowerCase();
  if (courier.includes('steadfast')) return steadfastMerchant ? `Merchant: ${steadfastMerchant}` : null;
  if (courier.includes('carrybee')) return carrybeeStore ? `Store: ${carrybeeStore}` : null;
  return null;
}

const stamp = () => {
  const iso = new Date(Date.now() + 6 * 3600_000).toISOString(); // Dhaka wall clock
  return `${iso.slice(0, 10)}-${iso.slice(11, 19).replace(/:/g, '')}`;
};

/**
 * Thermal-label PDF (one label per page) for the given integer order ids, in the order requested.
 * @returns {Promise<{buffer: Buffer, filename: string} | null>} null when none of the orders exist
 */
export async function renderLabelsPdf(ids, size = '2x3') {
  const rows = await Order.find({ numericId: { $in: ids } }).lean();
  if (!rows.length) return null;

  const byId = new Map(rows.map((o) => [o.numericId, o]));
  const orders = ids.map((id) => byId.get(id)).filter(Boolean);

  const productIds = [...new Set(orders.flatMap((o) => (o.items ?? []).map((i) => i.product)).filter(Boolean).map(String))];
  const [products, name, phone, address, steadfastMerchant, carrybeeStore] = await Promise.all([
    productIds.length ? Product.find({ _id: { $in: productIds } }).select('weightGrams').lean() : [],
    getSetting('store_name', ''),
    getSetting('store_phone', ''),
    getSetting('store_address', ''),
    getSetting('steadfast_merchant_id', ''),
    getSetting('carrybee_store_id', ''),
  ]);

  const weights = new Map(products.map((p) => [String(p._id), p.weightGrams ?? 0]));
  const shop = { name: name || 'LikeyShop', phone: phone || '', address: String(address || '') };
  const big = size === '3x3';

  const labels = await Promise.all(
    orders.map(async (order) =>
      labelHtml({
        order,
        shop,
        big,
        qr: await QRCode.toDataURL(trackUrl(order), { margin: 0, width: 240, errorCorrectionLevel: 'M' }),
        courierRef: courierRefOf(order, String(steadfastMerchant ?? '').trim(), String(carrybeeStore ?? '').trim()),
        grams: parcelWeightGrams(order, weights),
      })
    )
  );

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css(big)}</style></head><body>${labels.join('')}</body></html>`;
  const buffer = await htmlToPdf(html, { preferCSSPageSize: true });

  return { buffer, filename: `thermal-labels-${stamp()}.pdf` };
}