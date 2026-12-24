// Cancel storefront orders that were never paid. Before cancelling, ask Razorpay whether the
// order was in fact paid (a missed webhook or a closed tab) and confirm those orders instead.
// These orders never reduced stock (stock moves only when an order is confirmed), so nothing to restore.
import { FieldValue } from 'firebase-admin/firestore';
import { ORDERS, finalizeOrder, nowStamp } from './orders.js';

export const UNPAID_STATUSES = ['awaiting_payment', 'failed'];
export const MAX_ORDERS_PER_RUN = 200;

/** Unpaid, unconfirmed orders created before the cutoff. Pure, for testing. */
export function isAbandoned(order, cutoffIso) {
  return !!order
    && UNPAID_STATUSES.includes(order.paymentStatus)
    && !order.finalizedAt
    && order.status !== 'cancelled'
    && typeof order.createdAt === 'string'
    && order.createdAt < cutoffIso;
}

/** What Razorpay's payment list for an order means for us. Pure, for testing. */
export function paymentOutcome(payments, expectedPaise) {
  const list = Array.isArray(payments) ? payments : [];
  const captured = list.find(p => p?.status === 'captured');
  if (captured) {
    return Number(captured.amount) === Number(expectedPaise)
      ? { action: 'confirm', payment: captured }
      : { action: 'review', reason: `captured ${Number(captured.amount) / 100}, expected ${Number(expectedPaise) / 100}` };
  }
  // Money taken but not yet captured: leave it, so it is not cancelled while capture is pending
  if (list.some(p => p?.status === 'authorized')) return { action: 'wait' };
  return { action: 'cancel' };
}

/**
 * @param {FirebaseFirestore.Firestore} db
 * @param {object} opts
 * @param {Date}   [opts.now]
 * @param {number} opts.maxAgeMinutes
 * @param {(razorpayOrderId: string) => Promise<Array>} opts.fetchPayments  Razorpay payments of an order
 * @param {object} [opts.logger]
 */
export async function cleanupAbandonedOrders(db, { now = new Date(), maxAgeMinutes, fetchPayments, logger = console }) {
  const cutoffIso = new Date(now.getTime() - maxAgeMinutes * 60 * 1000).toISOString();
  const summary = { checked: 0, cancelled: 0, confirmed: 0, waiting: 0, review: 0, errors: 0 };

  // One equality query per status: no composite index needed; age is filtered here
  const candidates = [];
  for (const status of UNPAID_STATUSES) {
    const snap = await db.collection(ORDERS).where('paymentStatus', '==', status).limit(MAX_ORDERS_PER_RUN).get();
    snap.docs.forEach(d => {
      const order = d.data();
      if (isAbandoned(order, cutoffIso)) candidates.push({ ref: d.ref, order });
    });
  }

  for (const { ref, order } of candidates.slice(0, MAX_ORDERS_PER_RUN)) {
    summary.checked++;
    try {
      let outcome = { action: 'cancel' };
      if (order.razorpayOrderId) {
        outcome = paymentOutcome(await fetchPayments(order.razorpayOrderId), order.totalPaise);
      }

      if (outcome.action === 'confirm') {
        await finalizeOrder(db, order.id, {
          paymentStatus: 'paid',
          paymentFields: { razorpayPaymentId: outcome.payment.id, paidAt: new Date((outcome.payment.created_at || 0) * 1000 || now).toISOString() },
          timelineText: `Payment found during cleanup (Razorpay ${outcome.payment.id}); order confirmed.`
        });
        summary.confirmed++;
      } else if (outcome.action === 'wait') {
        summary.waiting++;
      } else if (outcome.action === 'review') {
        await ref.update({
          needsReview: true,
          timeline: FieldValue.arrayUnion({ time: nowStamp(), text: `⚠️ Payment amount mismatch found during cleanup (${outcome.reason}). Check in Razorpay.` })
        });
        summary.review++;
      } else {
        const didCancel = await cancelIfStillUnpaid(db, ref, maxAgeMinutes);
        if (didCancel) summary.cancelled++;
      }
    } catch (err) {
      summary.errors++;
      logger.error?.(`Cleanup failed for order ${order.id}: ${err.message}`);
    }
  }

  return summary;
}

/** Cancel in a transaction, so a payment confirmed meanwhile is never overwritten. */
async function cancelIfStillUnpaid(db, ref, maxAgeMinutes) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const order = snap.exists ? snap.data() : null;
    if (!order || order.finalizedAt || !UNPAID_STATUSES.includes(order.paymentStatus) || order.status === 'cancelled') return false;
    const hours = Math.round(maxAgeMinutes / 6) / 10;
    tx.update(ref, {
      status: 'cancelled',
      paymentStatus: 'expired',
      cancelledAt: new Date().toISOString(),
      cancelReason: 'payment_not_completed',
      timeline: [...(order.timeline || []), { time: nowStamp(), text: `Cancelled automatically: payment not completed within ${hours} h.` }]
    });
    return true;
  });
}
