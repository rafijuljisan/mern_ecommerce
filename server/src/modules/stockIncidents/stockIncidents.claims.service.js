import mongoose from 'mongoose';
import { isClaimable } from '../../config/incidentTypes.js';
import { StockIncident } from '../../models/StockIncident.js';
import { ApiError } from '../../utils/ApiError.js';
import { round2 } from '../../utils/money.js';
import { parseDay, todayYmd } from './stockIncidents.dates.js';

async function loadClaimable(id, session = null) {
  const incident = await StockIncident.findById(id).session(session);
  if (!incident) throw ApiError.notFound('Incident not found.');
  if (!isClaimable(incident)) throw new ApiError(422, 'A claim cannot be filed for this incident.');
  return incident;
}

/** Files a claim against the courier (or re-files one that was rejected). */
export async function fileClaim(id, amount) {
  const incident = await loadClaimable(id);

  if (!['none', 'rejected'].includes(incident.claimStatus)) {
    throw new ApiError(422, 'A claim is already open for this incident.');
  }
  if (amount < incident.claimReceived) {
    throw new ApiError(422, 'The claim cannot be lower than the compensation already received.');
  }

  incident.claimStatus = 'filed';
  incident.claimAmount = round2(amount);
  await incident.save();

  return incident;
}

/** Records compensation the courier paid. Tracking only: no accounts or ledger. */
export async function recordClaimPayment(id, { amount, date, reference, token }, user) {
  const paidOn = parseDay(date || todayYmd(), 'The payment date');
  let result = null;

  try {
    await mongoose.connection.transaction(async (session) => {
      const incident = await loadClaimable(id, session);

      if (!['filed', 'partial'].includes(incident.claimStatus)) {
        throw new ApiError(422, 'There is no open claim to record a payment against.');
      }

      // Already recorded (double click / retry).
      if (incident.claimPayments.some((payment) => payment.token === token)) {
        result = incident;
        return;
      }

      incident.claimPayments.push({
        token,
        amount: round2(amount),
        paidOn,
        reference: reference.trim() || null,
        recordedBy: user._id,
      });
      incident.claimReceived = round2(incident.claimReceived + amount);
      incident.claimStatus = incident.claimReceived >= incident.claimAmount - 0.004 ? 'paid' : 'partial';

      await incident.save({ session });
      result = incident;
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    console.error('Claim payment failed', id, err);
    throw new ApiError(422, `Could not record the payment: ${err.message}`);
  }

  return result;
}

/** The courier refused. The loss stays written off. */
export async function rejectClaim(id) {
  const incident = await loadClaimable(id);

  if (!['filed', 'partial'].includes(incident.claimStatus)) {
    throw new ApiError(422, 'There is no open claim to reject.');
  }

  incident.claimStatus = 'rejected';
  await incident.save();

  return incident;
}