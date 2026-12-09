import { Router } from 'express';
import { requireAdmin, requirePermission } from '../../middleware/auth.js';
import { chatUpload } from '../../middleware/chatUpload.js';
import { validate } from '../../middleware/validate.js';
import { activityContext } from '../../middleware/activityContext.js';
import { googleLogin, login, loginLimiter, logout, me, v1Authenticate } from './auth.js';
import { v1ErrorHandler, v1NotFound } from './errors.js';
import * as bulk from './bulk.js';
import * as chatApi from './chat.js';
import * as courier from './courier.js';
import * as pickup from './pickup.js';
import * as dashboard from './dashboard.js';
import * as documents from './documents.js';
import * as deviceTokens from './deviceTokens.js';
import * as leads from './leads.js';
import * as notifications from './notifications.js';
import * as orderForm from './orderForm.js';
import * as extras from './orderExtras.js';
import * as orders from './orders.js';
import * as s from './schemas.js';

/**
 * The existing Flutter admin app's API (Laravel contract): /api/v1/*
 * Integer ids, snake_case JSON, Sanctum-style device tokens, Laravel-shaped errors.
 */
const v1 = Router();

v1.post('/login', loginLimiter, validate(s.loginSchema), login);
v1.post('/login/google', loginLimiter, validate(s.googleLoginSchema), googleLogin);

const authed = Router();
authed.use(v1Authenticate, requireAdmin, activityContext);
authed.post('/logout', logout);
authed.get('/me', me);
authed.get('/dashboard', requirePermission('dashboard.view'), validate({ query: s.dashboardQuery }), dashboard.index);

/* --------------------------------- order form helpers --------------------------------- */
const form = Router();
form.use(requirePermission('orders.edit'));
form.get('/options', orderForm.options);
form.get('/products', validate({ query: s.productSearchQuery }), orderForm.products);
form.post('/shipping-quote', orderForm.shippingQuote);
authed.use('/order-form', form);

/* ------------------------------------- orders ------------------------------------- */
const o = Router();
o.param('order', orders.bindOrder);
o.use(requirePermission('orders.view'));

o.get('/', validate({ query: s.orderIndexQuery }), orders.index);
o.post('/', requirePermission('orders.edit'), orderForm.store);
o.get('/:order', orders.show);

const edit = requirePermission('orders.edit');
o.patch('/:order/status', edit, validate(s.updateStatusSchema), orders.updateStatus);
o.patch('/:order/payment-status', edit, validate(s.paymentStatusSchema), orders.updatePaymentStatus);
o.patch('/:order/tracking', edit, validate(s.trackingSchema), orders.updateTracking);
o.patch('/:order/customer', edit, validate(s.customerSchema), orders.updateCustomer);
o.patch('/:order/delivery-note', edit, validate(s.deliveryNoteSchema), orders.updateDeliveryNote);
o.patch('/:order/traffic-source', edit, validate(s.trafficSourceSchema), orders.updateTrafficSource);
o.post('/:order/notes', requirePermission('orders.notes'), validate(s.noteSchema), orders.addNote);
o.post('/:order/schedule', edit, validate(s.scheduleSchema), orders.schedule);
o.post('/:order/release-schedule', edit, orders.releaseSchedule);
o.post('/:order/hold', edit, validate(s.holdSchema), orders.hold);
o.post('/:order/release-hold', edit, orders.releaseHold);

// Bulk actions + labels (static paths, so they never clash with /:order).
o.post('/labels', validate(s.labelsSchema), documents.labels);
o.post('/bulk/status', edit, validate(s.bulkStatusSchema), bulk.updateStatus);
o.post('/bulk/mark-paid', edit, validate(s.bulkIdsSchema), bulk.markPaid);
o.post('/bulk/sync-courier', edit, validate(s.bulkSyncSchema), bulk.syncCourier);

// Read-only extras (orders.view, like Laravel's group gate).
o.get('/:order/ip-location', extras.ipLocation);
o.get('/:order/invoice', documents.invoice);

// Items, Meta/TikTok purchase, direct delivery, fraud and Steadfast history.
o.patch('/:order/items', edit, validate(s.updateItemsSchema), extras.updateItems);
o.post('/:order/confirm-purchase', edit, extras.confirmPurchase);
o.post('/:order/resend-purchase', edit, extras.resendPurchase);
o.post('/:order/cancel-and-flag-fraud', edit, validate(s.cancelAndFlagSchema), extras.cancelAndFlagFraud);
o.post('/:order/steadfast-check', edit, extras.recheckSteadfastHistory);
o.post('/:order/fraud/check', edit, extras.runFraudCheck);
o.post('/:order/fraud/mark-fraud', edit, extras.markAsFraud);
o.post('/:order/fraud/mark-safe', edit, extras.markAsSafe);
o.post('/:order/fraud/clear-flag', edit, extras.unflagOrder);
o.post('/:order/direct-delivery', edit, validate(s.directDeliverySchema), extras.markDirectDelivery);
o.post('/:order/direct-delivery/undo', edit, extras.revertDirectDelivery);

// Courier booking (Steadfast + Carrybee)
o.get('/:order/courier/options', edit, courier.options);
o.post('/:order/courier/book', edit, validate(s.bookCourierSchema), courier.book);
o.post('/:order/courier/sync', edit, courier.sync);

// Steadfast return requests
o.post('/:order/return-request', edit, validate(s.returnRequestSchema), courier.requestReturn);
o.post('/:order/return-request/sync', edit, courier.syncReturn);
authed.use('/orders', o);

/* -------------------- Steadfast pickup + Carrybee location pickers -------------------- */
const p = Router();
p.use(requirePermission('orders.view'));
p.get('/status', pickup.status);
p.post('/request', edit, validate(s.pickupRequestSchema), pickup.requestPickup);
authed.use('/pickup', p);

const cb = Router();
cb.use(edit);
cb.get('/cities', courier.carrybeeCitiesList);
cb.get('/cities/:cityId(\\d+)/zones', courier.carrybeeZonesList);
cb.get('/cities/:cityId(\\d+)/zones/:zoneId(\\d+)/areas', courier.carrybeeAreasList);
authed.use('/courier/carrybee', cb);

/* ------------------------------- incomplete orders ------------------------------- */
const l = Router();
l.param('incompleteOrder', leads.bindLead);
l.use(requirePermission('orders.view'));

l.get('/', validate({ query: s.leadIndexQuery }), leads.index);
l.patch('/:incompleteOrder/call-status', edit, validate(s.callStatusSchema), leads.updateCallStatus);
l.post('/:incompleteOrder/abandon', edit, leads.markAbandoned);
l.post('/:incompleteOrder/confirm', edit, orderForm.confirmIncomplete);
l.delete('/:incompleteOrder', edit, leads.destroy);
authed.use('/incomplete-orders', l);

/* ------------------------- in-app notification bell + push tokens ------------------------- */
// Same as Laravel: any signed-in admin, no extra permission. Static paths are declared before /:id/read.
const n = Router();
n.get('/', validate({ query: s.notificationIndexQuery }), notifications.index);
n.get('/unread-count', notifications.unreadCount);
n.post('/read-all', notifications.markAllRead);
n.delete('/', notifications.destroyAll);
n.patch('/:id/read', notifications.uuidParam, notifications.markRead);
authed.use('/notifications', n);

/* ------------------------------------- team chat ------------------------------------- */
// Same abilities as Laravel: chat.view for everything, chat.send for writing and mention search.
const chat = Router();
const chatSend = requirePermission('chat.send');
chat.use(requirePermission('chat.view'));
chat.get('/unread-count', chatApi.unreadCount);
chat.get('/conversations', chatApi.conversations);
chat.get('/conversations/:conversation(\\d+)/messages', chatApi.messages);
chat.post('/conversations/:conversation(\\d+)/messages', chatSend, chatUpload, validate(s.sendChatMessageSchema), chatApi.send);
chat.patch('/messages/:message(\\d+)', chatSend, validate(s.editChatMessageSchema), chatApi.update);
chat.delete('/messages/:message(\\d+)', chatSend, chatApi.destroy);
chat.get('/mentions', chatSend, chatApi.mentions);
chat.get('/attachments/:attachment(\\d+)', chatApi.attachment);
authed.use('/chat', chat);

authed.post('/device-tokens', validate(s.deviceTokenSchema), deviceTokens.store);
authed.delete('/device-tokens', deviceTokens.mergeQuery, validate(s.deviceTokenRemoveSchema), deviceTokens.destroy);

v1.use(authed);
v1.use(v1NotFound);
v1.use(v1ErrorHandler);

export default v1;
