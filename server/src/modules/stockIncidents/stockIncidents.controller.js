import { CLAIM_STATUSES, INCIDENT_STATUSES, INCIDENT_TYPE_KEYS } from '../../config/incidentTypes.js';
import { ApiError } from '../../utils/ApiError.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import * as claims from './stockIncidents.claims.service.js';
import { presentIncident } from './stockIncidents.presenter.js';
import * as records from './stockIncidents.record.service.js';
import { claimPaymentSchema, fileClaimSchema, recordSchema, reverseSchema } from './stockIncidents.schema.js';
import * as service from './stockIncidents.service.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const text = (value, max = 100) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const oneOf = (value, allowed) => (allowed.includes(value) ? value : '');

const positiveInt = (value, fallback, max) => {
  const n = Number.parseInt(value, 10);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(n, max);
};

/** Tampered or invalid filters are dropped, never thrown on. */
function parseListQuery(query) {
  const from = text(query.from, 10);
  const to = text(query.to, 10);

  return {
    page: positiveInt(query.page, 1, 100000),
    limit: positiveInt(query.limit, 20, 100),
    search: text(query.search),
    type: oneOf(text(query.type, 40), INCIDENT_TYPE_KEYS),
    status: oneOf(text(query.status, 20), INCIDENT_STATUSES),
    claim: oneOf(text(query.claim, 20), CLAIM_STATUSES),
    from: DATE_RE.test(from) ? from : '',
    to: DATE_RE.test(to) ? to : '',
  };
}

/** Validates a request body; the first problem becomes the message, all of them go in `errors`. */
function parseBody(schema, body) {
  const result = schema.safeParse(body ?? {});
  if (result.success) return result.data;

  const errors = result.error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  throw new ApiError(422, errors[0]?.message ?? 'Invalid input.', errors);
}

function idParam(req) {
  if (!service.isObjectId(req.params.id)) throw ApiError.notFound('Incident not found.');
  return req.params.id;
}

export const options = asyncHandler(async (_req, res) => {
  res.json({ success: true, data: service.options() });
});

export const list = asyncHandler(async (req, res) => {
  const { items, meta } = await service.list(parseListQuery(req.query));
  res.json({ success: true, data: items, meta });
});

export const orderLookup = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.lookupOrder(req.query.q) });
});

export const productSearch = asyncHandler(async (req, res) => {
  res.json({ success: true, data: await service.searchProducts(req.query.q) });
});

export const record = asyncHandler(async (req, res) => {
  const input = parseBody(recordSchema, req.body);

  const result =
    input.mode === 'order'
      ? await records.recordOrderIncident(input, req.user)
      : await records.recordStockIncident(input, req.user);

  res.status(result.duplicate ? 200 : 201).json({
    success: true,
    data: { incidents: result.incidents.map(presentIncident), duplicate: result.duplicate },
  });
});

export const fileClaim = asyncHandler(async (req, res) => {
  const { amount } = parseBody(fileClaimSchema, req.body);
  res.json({ success: true, data: presentIncident(await claims.fileClaim(idParam(req), amount)) });
});

export const recordPayment = asyncHandler(async (req, res) => {
  const input = parseBody(claimPaymentSchema, req.body);
  res.json({ success: true, data: presentIncident(await claims.recordClaimPayment(idParam(req), input, req.user)) });
});

export const rejectClaim = asyncHandler(async (req, res) => {
  res.json({ success: true, data: presentIncident(await claims.rejectClaim(idParam(req))) });
});

export const reverse = asyncHandler(async (req, res) => {
  const { reason } = parseBody(reverseSchema, req.body);
  const rows = await records.reverseIncident(idParam(req), reason, req.user);
  res.json({ success: true, data: { incidents: rows.map(presentIncident) } });
});