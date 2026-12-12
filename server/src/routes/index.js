import { Router } from 'express';
import { authenticate, requireAdmin } from '../middleware/auth.js';
import authRoutes from '../modules/auth/auth.routes.js';
import { adminRoutes as categoryAdmin, publicRoutes as categoryPublic } from '../modules/categories/categories.routes.js';
import { adminRoutes as productAdmin, publicRoutes as productPublic } from '../modules/products/products.routes.js';
import { adminRoutes as reviewAdmin, publicRoutes as reviewPublic } from '../modules/reviews/reviews.routes.js';
import { adminRoutes as faqLibraryAdmin } from '../modules/faqLibrary/faqLibrary.routes.js';
import { adminRoutes as bannerAdmin, publicRoutes as bannerPublic } from '../modules/banners/banners.routes.js';
import { adminRoutes as couponAdmin, publicRoutes as couponPublic } from '../modules/coupons/coupons.routes.js';
import { adminRoutes as shippingAdmin, publicRoutes as shippingPublic } from '../modules/shipping/shipping.routes.js';
import { adminRoutes as settingsAdmin, publicRoutes as settingsPublic } from '../modules/settings/settings.routes.js';
import { adminRoutes as orderAdmin } from '../modules/orders/orders.routes.js';
import cartRoutes from '../modules/cart/cart.routes.js';
import v1Routes from '../modules/v1/routes.js';
import checkoutRoutes from '../modules/checkout/checkout.routes.js';
import trackingRoutes from '../modules/tracking/tracking.routes.js';
import accountRoutes from '../modules/account/account.routes.js';
import twoFactorRoutes from '../modules/twoFactor/twoFactor.routes.js';
import { adminRoutes as incompleteAdmin, publicRoutes as leadsPublic } from '../modules/incomplete/incomplete.routes.js';
import uploadRoutes from '../modules/uploads/uploads.routes.js';
import webhookRoutes from '../modules/webhooks/webhooks.routes.js';
import { adminRoutes as dashboardAdmin } from '../modules/dashboard/dashboard.routes.js';
import { adminRoutes as activityAdmin } from '../modules/activity/activity.routes.js';
import { activityContext } from '../middleware/activityContext.js';
import { adminRoutes as fraudAdmin } from '../modules/fraud/fraud.routes.js';
import { adminRoutes as rolesAdmin } from '../modules/roles/roles.routes.js';
import { adminRoutes as staffAdmin } from '../modules/staff/staff.routes.js';
import { adminRoutes as customersAdmin } from '../modules/customers/customers.routes.js';
import { adminRoutes as loginAttemptsAdmin } from '../modules/loginAttempts/loginAttempts.routes.js';
import { adminRoutes as notificationsAdmin } from '../modules/notifications/notifications.routes.js';
import { adminRoutes as conversionsAdmin } from '../modules/conversions/conversions.routes.js';
import { adminRoutes as chatAdmin } from '../modules/chat/chat.routes.js';
import { publicRoutes as visitorPublic } from '../modules/visitors/visitors.routes.js';
import { adminRoutes as analyticsAdmin } from '../modules/analytics/analytics.routes.js';
import { adminRoutes as devicesAdmin } from '../modules/devices/devices.routes.js';
import { adminRoutes as stockIncidentsAdmin } from '../modules/stockIncidents/stockIncidents.routes.js';
import { adminRoutes as searchAdmin } from '../modules/search/search.routes.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, status: 'ok', time: new Date().toISOString() });
});

/* ---------------------------- public (storefront) ---------------------------- */
router.use('/auth', authRoutes);
router.use('/categories', categoryPublic);
router.use('/products', productPublic);
router.use('/products', reviewPublic); // /products/:slug/reviews
router.use('/banners', bannerPublic);
router.use('/coupons', couponPublic);
router.use('/shipping-zones', shippingPublic);
router.use('/settings', settingsPublic);
router.use('/cart', cartRoutes);

// The existing Flutter admin app's API contract (Laravel-compatible): /api/v1/*
router.use('/v1', v1Routes);
router.use('/checkout', checkoutRoutes);
router.use('/leads', leadsPublic);
router.use('/track', trackingRoutes);
router.use('/t', visitorPublic); // visitor beacons + search log: /api/t/pv, /api/t/ping, /api/t/search
router.use('/account/two-factor', twoFactorRoutes);
router.use('/account', accountRoutes);
router.use('/webhooks', webhookRoutes);

/* ------------------------------ admin (staff only) ------------------------------ */
const admin = Router();
admin.use(authenticate, requireAdmin, activityContext);
admin.use('/categories', categoryAdmin);
admin.use('/products', productAdmin);
admin.use('/reviews', reviewAdmin);
admin.use('/faq-library', faqLibraryAdmin);
admin.use('/banners', bannerAdmin);
admin.use('/coupons', couponAdmin);
admin.use('/shipping-zones', shippingAdmin);
admin.use('/settings', settingsAdmin);
admin.use('/orders', orderAdmin);
admin.use('/incomplete-orders', incompleteAdmin);
admin.use('/uploads', uploadRoutes);
admin.use('/dashboard', dashboardAdmin);
admin.use('/activity-logs', activityAdmin);
admin.use('/fraud-lists', fraudAdmin);
admin.use('/roles', rolesAdmin);
admin.use('/device-tokens', devicesAdmin);
admin.use('/stock-incidents', stockIncidentsAdmin);
admin.use('/staff', staffAdmin);
admin.use('/customers', customersAdmin);
admin.use('/login-attempts', loginAttemptsAdmin);
admin.use('/notifications', notificationsAdmin);
admin.use('/conversion-events', conversionsAdmin);
admin.use('/chat', chatAdmin);
admin.use('/analytics', analyticsAdmin);
admin.use('/search', searchAdmin);

router.use('/admin', admin);

export default router;
