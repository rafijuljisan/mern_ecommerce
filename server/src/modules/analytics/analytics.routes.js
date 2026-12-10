import { Router } from 'express';
import { requirePermission } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import * as controller from './analytics.controller.js';
import { reportQuery, trafficQuery, visitorsQuery } from './analytics.schema.js';

/** Mounted under /api/admin/analytics (authenticate + requireAdmin are applied by the admin router). */
export const adminRoutes = Router();

// Laravel: can:dashboard.view on /admin/analytics and /admin/analytics/pdf
adminRoutes.get('/report', requirePermission('dashboard.view'), validate(reportQuery), controller.report);
adminRoutes.get('/export/sales.csv', requirePermission('dashboard.view'), validate(reportQuery), controller.exportSales);
adminRoutes.get('/export/products.csv', requirePermission('dashboard.view'), validate(reportQuery), controller.exportProducts);
adminRoutes.get('/export/report.pdf', requirePermission('dashboard.view'), validate(reportQuery), controller.exportPdf);

adminRoutes.get('/traffic-sources', requirePermission('dashboard.view', 'orders.view'), validate(trafficQuery), controller.trafficSources);

// Laravel: VisitorStats::mount() aborts unless can('dashboard.visitors')
adminRoutes.get('/visitors', requirePermission('dashboard.visitors'), validate(visitorsQuery), controller.visitors);