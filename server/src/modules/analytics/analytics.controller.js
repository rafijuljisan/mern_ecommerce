import { asyncHandler } from '../../utils/asyncHandler.js';
import { dhakaBounds } from '../../utils/dhaka.js';
import { buildReport, resolveRange, trafficSourceStats } from '../../services/analyticsReport.js';
import { productsCsv, renderReportPdf, streamSalesCsv } from '../../services/analyticsExport.js';
import { getVisitorStats } from '../../services/visitorStats.js';

export const report = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await buildReport(req.query) });
});

export const exportSales = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="sales-report-${range.fromDay}-to-${range.toDay}.csv"`,
    'Cache-Control': 'no-store',
  });

  try {
    await streamSalesCsv(range, res);
  } catch (err) {
    console.error('Sales export failed:', err);
  }
  res.end();
});

export const exportProducts = asyncHandler(async (req, res) => {
  const range = resolveRange(req.query);

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="products-report-${range.fromDay}-to-${range.toDay}.csv"`,
    'Cache-Control': 'no-store',
  });
  res.send(await productsCsv(range, req.query.basis));
});

export const exportPdf = asyncHandler(async (req, res) => {
  const { buffer, filename } = await renderReportPdf(await buildReport(req.query, { includeOrders: true }));

  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Content-Length': buffer.length,
    'Cache-Control': 'no-store',
  });
  res.send(buffer);
});

/** Orders and revenue per traffic source, for the optional date window (same names as the orders filters). */
export const trafficSources = asyncHandler(async (req, res) => {
  const { from, to } = dhakaBounds(req.query.dateStart, req.query.dateEnd);
  res.json({ success: true, data: await trafficSourceStats({ from, to }, req.query.basis) });
});

export const visitors = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getVisitorStats(req.query.range) });
});