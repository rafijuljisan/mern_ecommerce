import { Order } from '../models/Order.js';
import { csvRow } from '../utils/csv.js';
import { formatDhaka } from '../utils/dhaka.js';
import { bestSelling, revenueCond } from './analyticsReport.js';
import { esc, FONT_STACK, fontFaceCss, htmlToPdf } from './pdf.js';
import { getSetting } from './settingsService.js';
import { sourceLabel } from './trafficSource.js';

const BOM = '\uFEFF'; // so Excel opens the UTF-8 file correctly

/** Streams every order of the range as CSV (all statuses, like Laravel's sales export). */
export async function streamSalesCsv(range, res) {
  res.write(
    BOM +
      csvRow([
        'Order #', 'Date', 'Customer', 'Email', 'Phone', 'City', 'Items', 'Subtotal', 'Shipping', 'Discount',
        'Total', 'Status', 'Payment status', 'Payment method', 'Traffic source', 'Campaign',
      ])
  );

  const cursor = Order.find({ createdAt: { $gte: range.from, $lte: range.to } })
    .sort({ createdAt: -1 })
    .select(
      'orderNumber createdAt customerName customerEmail customerPhone city items subtotal shippingCost discount total status paymentStatus paymentMethod trafficSource utmCampaign'
    )
    .lean()
    .cursor();

  for await (const order of cursor) {
    const line = csvRow([
      order.orderNumber,
      formatDhaka(order.createdAt),
      order.customerName,
      order.customerEmail,
      order.customerPhone,
      order.city,
      order.items?.length ?? 0,
      order.subtotal,
      order.shippingCost,
      order.discount,
      order.total,
      order.status,
      order.paymentStatus,
      order.paymentMethod,
      sourceLabel(order.trafficSource),
      order.utmCampaign,
    ]);

    // eslint-disable-next-line no-await-in-loop
    if (!res.write(line)) await new Promise((resolve) => res.once('drain', resolve));
  }
}

export async function productsCsv(range, basis) {
  const rows = await bestSelling(range, revenueCond(basis), null);
  return BOM + csvRow(['Product', 'Units sold', 'Orders', 'Revenue']) + rows.map((r) => csvRow([r.name, r.quantity, r.orders, r.revenue])).join('');
}

/* ------------------------------------------------ PDF ------------------------------------------------ */

const money = (value) => Number(value ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cap = (value) => String(value ?? '').replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

const CSS = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: ${FONT_STACK}; font-size: 9.5pt; color: #374151; line-height: 1.45; }
  table { border-collapse: collapse; width: 100%; }
  h1 { font-size: 20pt; color: #111827; letter-spacing: .3px; }
  h2 { font-size: 11pt; color: #111827; margin: 22px 0 8px; }
  .muted { color: #6b7280; } .right { text-align: right; } .center { text-align: center; } .bold { font-weight: bold; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #4f46e5; padding-bottom: 10px; }
  .kpis { display: flex; gap: 10px; margin-top: 16px; }
  .kpi { flex: 1; border: 1px solid #e5e7eb; border-radius: 8px; padding: 10px 12px; }
  .kpi .label { font-size: 8pt; text-transform: uppercase; letter-spacing: .5px; color: #6b7280; }
  .kpi .value { font-size: 14pt; font-weight: bold; color: #111827; margin-top: 2px; }
  .kpi .delta { font-size: 8pt; margin-top: 2px; }
  .up { color: #059669; } .down { color: #dc2626; }
  .cols { display: flex; gap: 18px; } .cols > div { flex: 1; }
  th { background: #f9fafb; color: #6b7280; font-size: 7.5pt; text-transform: uppercase; text-align: left; padding: 7px 8px; border-bottom: 1px solid #e5e7eb; }
  td { padding: 6px 8px; border-bottom: 1px solid #f3f4f6; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .foot { margin-top: 24px; font-size: 8pt; color: #9ca3af; text-align: center; }
`;

function delta(kpi) {
  if (!kpi.change) return '<span class="muted">no change</span>';
  const up = kpi.change > 0;
  return `<span class="${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${Math.abs(kpi.change)}%</span> <span class="muted">vs previous period</span>`;
}

const table = (headers, rows, rightFrom = 1) => `
  <table>
    <thead><tr>${headers.map((h, i) => `<th class="${i >= rightFrom ? 'right' : ''}">${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.length ? rows.map((cells) => `<tr>${cells.map((c, i) => `<td class="${i >= rightFrom ? 'right' : ''}">${c}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${headers.length}" class="muted center">No data for this period</td></tr>`}</tbody>
  </table>`;

/** @param report the result of buildReport(query, { includeOrders: true }) */
export async function renderReportPdf(report) {
  const [storeName, currencySetting] = await Promise.all([getSetting('store_name', ''), getSetting('store_currency', '৳')]);
  const cur = esc(currencySetting || '৳');
  const { kpis, range } = report;

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><style>${fontFaceCss()}${CSS}</style></head><body>
    <div class="head">
      <div><h1>Sales report</h1><div class="muted">${esc(range.label)}</div></div>
      <div class="right muted"><div class="bold" style="color:#111827">${esc(storeName || 'LikeyShop')}</div><div>${report.basis === 'paid' ? 'Paid orders only' : 'All orders except cancelled / returned'}</div></div>
    </div>

    <div class="kpis">
      <div class="kpi"><div class="label">Revenue</div><div class="value">${cur}${money(kpis.revenue.value)}</div><div class="delta">${delta(kpis.revenue)}</div></div>
      <div class="kpi"><div class="label">Orders</div><div class="value">${kpis.orders.value}</div><div class="delta">${delta(kpis.orders)}</div></div>
      <div class="kpi"><div class="label">Avg. order value</div><div class="value">${cur}${money(kpis.avgOrder.value)}</div><div class="delta">${delta(kpis.avgOrder)}</div></div>
      <div class="kpi"><div class="label">New customers</div><div class="value">${kpis.newCustomers.value}</div><div class="delta">${delta(kpis.newCustomers)}</div></div>
    </div>

    <div class="cols">
      <div>
        <h2>Order status</h2>
        ${table(['Status', 'Orders', 'Share'], report.statusBreakdown.items.filter((s) => s.count > 0).map((s) => [esc(s.label), s.count, `${s.percent}%`]))}
      </div>
      <div>
        <h2>Payment methods</h2>
        ${table(['Method', 'Orders', 'Revenue'], report.paymentMethods.map((p) => [esc(p.method === 'cod' ? 'COD' : cap(p.method)), p.orders, `${cur}${money(p.revenue)}`]))}
      </div>
    </div>

    <h2>Best selling products</h2>
    ${table(['Product', 'Units', 'Orders', 'Revenue'], report.bestSelling.map((p) => [esc(p.name), p.quantity, p.orders, `${cur}${money(p.revenue)}`]))}

    <div class="cols">
      <div>
        <h2>Traffic sources</h2>
        ${table(['Source', 'Orders', 'Revenue'], report.trafficSources.items.map((s) => [esc(s.label), s.orders, `${cur}${money(s.revenue)}`]))}
      </div>
      <div>
        <h2>Top cities</h2>
        ${table(['City', 'Orders', 'Revenue'], report.topCities.map((c) => [esc(c.city), c.orders, `${cur}${money(c.revenue)}`]))}
      </div>
    </div>

    <h2>Latest orders</h2>
    ${table(
      ['Order', 'Date', 'Customer', 'Status', 'Total'],
      (report.recentOrders ?? []).map((o) => [esc(o.orderNumber), esc(formatDhaka(o.createdAt)), esc(o.customerName), esc(cap(o.status)), `${cur}${money(o.total)}`]),
      4
    )}

    <div class="foot">Generated ${esc(formatDhaka(new Date()))} (Dhaka time)</div>
  </body></html>`;

  const buffer = await htmlToPdf(html, { format: 'A4', margin: { top: '12mm', bottom: '12mm', left: '12mm', right: '12mm' } });
  return { buffer, filename: `report-${range.from}-to-${range.to}.pdf` };
}