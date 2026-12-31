// Cloud Functions: server-side checkout, Razorpay payment verification, webhook and refunds.
//
// Configuration (never put secrets in the web app or in Firestore):
//   firebase functions:secrets:set RAZORPAY_KEY_SECRET
//   firebase functions:secrets:set RAZORPAY_WEBHOOK_SECRET
//   RAZORPAY_KEY_ID goes in functions/.env (public key id, e.g. rzp_test_xxx)
//   APP_CHECK_ENFORCE=false in functions/.env turns App Check enforcement off (monitoring mode)
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { setGlobalOptions, logger } from 'firebase-functions/v2';
import { defineSecret, defineString, defineBoolean, defineInt } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

import { priceOrder, validateCheckoutDetails, PricingError } from './src/pricing.js';
import * as razorpay from './src/razorpay.js';
import { cleanupAbandonedOrders } from './src/cleanup.js';
import { lookupOrderForTracking } from './src/tracking.js';
import {
  ORDERS, loadProducts, loadStoreDoc, createOrderDoc, finalizeOrder,
  cancelConfirmedOrder, findOrderByRazorpayOrderId, markPaymentFailed, publicOrderSummary, nowStamp
} from './src/orders.js';

initializeApp();
const db = getFirestore();

setGlobalOptions({ region: 'asia-south1', maxInstances: 10 });

const RAZORPAY_KEY_ID = defineString('RAZORPAY_KEY_ID');
const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');

const PAYMENT_METHODS = ['razorpay', 'cod', 'upi'];

// App Check: only requests from the real website (reCAPTCHA Enterprise) reach the callable functions.
// Set APP_CHECK_ENFORCE=false in functions/.env to deploy in monitoring mode first
// (Firebase Console -> App Check shows verified vs unverified calls), then set it to true to enforce.
const ENFORCE_APP_CHECK = defineBoolean('APP_CHECK_ENFORCE', {
  default: true,
  description: 'Reject checkout and refund calls without a valid App Check token'
});
const appCheckOptions = { enforceAppCheck: ENFORCE_APP_CHECK };
// placeOrder also consumes each token (replay protection): a captured token cannot be reused to flood orders.
const placeOrderAppCheckOptions = { enforceAppCheck: ENFORCE_APP_CHECK, consumeAppCheckToken: ENFORCE_APP_CHECK };

const keys = () => ({ keyId: RAZORPAY_KEY_ID.value(), keySecret: RAZORPAY_KEY_SECRET.value() });

const toHttpsError = (err) => {
  if (err instanceof HttpsError) return err;
  if (err instanceof PricingError) return new HttpsError(err.code, err.message);
  logger.error(err);
  return new HttpsError('internal', 'Something went wrong while processing your order. Please try again.');
};

// ---------------------------------------------------------------------------
// placeOrder: price the cart on the server and create the order.
//   razorpay  -> order is 'awaiting_payment'; returns the Razorpay order to open checkout
//   cod / upi -> order is confirmed now with paymentStatus 'pending' (staff confirm payment)
// ---------------------------------------------------------------------------
export const placeOrder = onCall({ secrets: [RAZORPAY_KEY_SECRET], ...placeOrderAppCheckOptions }, async (request) => {
  try {
    if (!ENFORCE_APP_CHECK.value() && !request.app) {
      logger.warn('placeOrder called without a valid App Check token (monitoring mode, allowed)');
    }
    const data = request.data || {};
    const paymentMethod = String(data.paymentMethod || '');
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      throw new HttpsError('invalid-argument', 'Please choose a payment method.');
    }

    const settings = await loadStoreDoc(db, 'aeon_settings', {});
    const enabled = {
      razorpay: settings.enableRazorpay !== false,
      cod: settings.enableCod !== false,
      upi: settings.enableUpiDirect !== false
    };
    if (!enabled[paymentMethod]) {
      throw new HttpsError('failed-precondition', 'This payment method is not available right now.');
    }

    const details = validateCheckoutDetails(data, settings);
    const pickup = details.deliveryMethod === 'pickup';
    const ids = Array.isArray(data.items) ? data.items.map(i => String(i?.id ?? '')) : [];
    const [products, discounts] = await Promise.all([
      loadProducts(db, ids),
      loadStoreDoc(db, 'aeon_discounts', [])
    ]);
    const priced = priceOrder({ items: data.items, products, discounts, settings, couponCode: data.couponCode, pickup });

    if (paymentMethod === 'razorpay' && priced.totalPaise < 100) {
      throw new HttpsError('failed-precondition', 'Online payment needs an order total of at least ₹1.');
    }

    const order = await createOrderDoc(db, {
      // From the verified Firebase ID token, never from the request body: links the order to the
      // signed-in customer so only they (and staff) can read it. Guests: null.
      customerUid: request.auth?.uid || null,
      customerName: details.customer.name,
      customerPhone: details.customer.phone,
      customerEmail: details.customer.email,
      deliveryMethod: details.deliveryMethod,
      shippingAddress: details.shippingAddress,
      gstDetails: details.gstDetails,
      customerNote: details.customerNote,
      items: priced.items,
      subtotal: priced.subtotal,
      depositTotal: 0,
      discountAmount: priced.discountAmount,
      couponCode: priced.couponCode,
      shippingFee: priced.shippingFee,
      total: priced.total,
      totalPaise: priced.totalPaise,
      paymentMethod,
      paymentStatus: paymentMethod === 'razorpay' ? 'awaiting_payment' : 'pending',
      status: paymentMethod === 'razorpay' ? 'awaiting_payment' : 'pending',
      orderType: 'buy',
      source: 'storefront',
      timelineText: paymentMethod === 'razorpay'
        ? 'Order created, waiting for online payment.'
        : `Order placed with ${paymentMethod !== 'cod' ? 'direct UPI' : pickup ? 'payment at pickup' : 'cash on delivery'}.`
    });

    if (paymentMethod !== 'razorpay') {
      const { order: confirmed } = await finalizeOrder(db, order.id, {
        paymentStatus: 'pending',
        timelineText: paymentMethod === 'cod'
          ? `Order confirmed. Payment to be collected ${pickup ? 'at pickup' : 'on delivery'}.`
          : 'Order confirmed. Waiting for staff to confirm the UPI payment.'
      });
      return { order: publicOrderSummary(confirmed) };
    }

    const { keyId, keySecret } = keys();
    let rzpOrder;
    try {
      rzpOrder = await razorpay.createOrder({
        keyId, keySecret,
        amountPaise: priced.totalPaise,
        receipt: order.id,
        notes: { orderId: order.id }
      });
    } catch (err) {
      logger.error('Razorpay order creation failed', { orderId: order.id, error: err.message });
      await db.collection(ORDERS).doc(order.id).update({
        paymentStatus: 'failed',
        timeline: FieldValue.arrayUnion({ time: nowStamp(), text: 'Could not start online payment with Razorpay.' })
      });
      throw new HttpsError('unavailable', 'Online payment is unavailable right now. Please try again or choose another payment method.');
    }

    await db.collection(ORDERS).doc(order.id).update({ razorpayOrderId: rzpOrder.id });

    return {
      orderId: order.id,
      razorpayOrderId: rzpOrder.id,
      amountPaise: priced.totalPaise,
      currency: 'INR',
      keyId,
      total: priced.total
    };
  } catch (err) {
    throw toHttpsError(err);
  }
});

// ---------------------------------------------------------------------------
// verifyRazorpayPayment: called by the browser after Razorpay checkout succeeds.
// The signature proves the payment belongs to this Razorpay order.
// ---------------------------------------------------------------------------
export const verifyRazorpayPayment = onCall({ secrets: [RAZORPAY_KEY_SECRET], ...appCheckOptions }, async (request) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, signature } = request.data || {};
    if (!orderId || !razorpayOrderId || !razorpayPaymentId || !signature) {
      throw new HttpsError('invalid-argument', 'Missing payment details.');
    }

    const snap = await db.collection(ORDERS).doc(String(orderId)).get();
    if (!snap.exists) throw new HttpsError('not-found', 'Order not found.');
    const order = snap.data();
    if (order.razorpayOrderId !== razorpayOrderId) {
      throw new HttpsError('permission-denied', 'This payment does not belong to this order.');
    }

    const valid = razorpay.verifyPaymentSignature({
      razorpayOrderId, razorpayPaymentId, signature, keySecret: RAZORPAY_KEY_SECRET.value()
    });
    if (!valid) {
      logger.warn('Invalid Razorpay signature', { orderId });
      throw new HttpsError('permission-denied', 'Payment could not be verified.');
    }

    const { order: confirmed } = await finalizeOrder(db, String(orderId), {
      paymentStatus: 'paid',
      paymentFields: { razorpayPaymentId, paidAt: new Date().toISOString() },
      timelineText: `Payment verified (Razorpay ${razorpayPaymentId}).`
    });
    return { order: publicOrderSummary(confirmed) };
  } catch (err) {
    throw toHttpsError(err);
  }
});

// ---------------------------------------------------------------------------
// razorpayWebhook: backup for customers who pay and close the tab, plus failed payments.
// Configure in Razorpay Dashboard -> Webhooks with events payment.captured, order.paid, payment.failed.
// ---------------------------------------------------------------------------
export const razorpayWebhook = onRequest({ secrets: [RAZORPAY_WEBHOOK_SECRET] }, async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method not allowed');
    return;
  }

  const valid = razorpay.verifyWebhookSignature({
    rawBody: req.rawBody,
    signature: req.get('x-razorpay-signature'),
    webhookSecret: RAZORPAY_WEBHOOK_SECRET.value()
  });
  if (!valid) {
    logger.warn('Rejected webhook with invalid signature');
    res.status(400).send('Invalid signature');
    return;
  }

  try {
    const event = req.body?.event;
    const payment = req.body?.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id || req.body?.payload?.order?.entity?.id;
    if (!rzpOrderId) {
      res.status(200).send('ignored');
      return;
    }

    const found = await findOrderByRazorpayOrderId(db, rzpOrderId);
    if (!found) {
      logger.warn('Webhook for unknown Razorpay order', { rzpOrderId, event });
      res.status(200).send('unknown order');
      return;
    }

    if (event === 'payment.captured' || event === 'order.paid') {
      if (payment && Number(payment.amount) !== Number(found.order.totalPaise)) {
        logger.error('Payment amount mismatch', { orderId: found.order.id, paid: payment.amount, expected: found.order.totalPaise });
        await found.ref.update({
          timeline: FieldValue.arrayUnion({ time: nowStamp(), text: `⚠️ Payment amount mismatch: received ${payment.amount / 100}, expected ${found.order.total}. Check in Razorpay.` })
        });
        res.status(200).send('amount mismatch');
        return;
      }
      await finalizeOrder(db, found.order.id, {
        paymentStatus: 'paid',
        paymentFields: { razorpayPaymentId: payment?.id || found.order.razorpayPaymentId || null, paidAt: new Date().toISOString() },
        timelineText: `Payment confirmed by Razorpay webhook (${event}).`
      });
    } else if (event === 'payment.failed') {
      await markPaymentFailed(db, found.ref, payment?.error_description);
    }

    res.status(200).send('ok');
  } catch (err) {
    logger.error('Webhook processing failed', err);
    res.status(500).send('error'); // Razorpay retries on non-2xx
  }
});

// ---------------------------------------------------------------------------
// Orders staff: Super Admin, Order/Support Agent
// ---------------------------------------------------------------------------
const ORDER_ROLES = ['Super Admin', 'Order/Support Agent'];

/** Email of the signed-in orders staff member; throws for anyone else. */
async function requireOrderStaff(request, refusal) {
  const token = request.auth?.token;
  if (!token?.email || token.email_verified !== true) {
    throw new HttpsError('unauthenticated', 'Sign in with a verified staff account.');
  }
  const snap = await db.collection('healthcare_staff').doc(token.email.toLowerCase()).get();
  const staff = snap.exists ? snap.data() : null;
  if (staff?.status !== 'approved' || !ORDER_ROLES.includes(staff.role)) {
    throw new HttpsError('permission-denied', refusal);
  }
  return token.email;
}

// confirmManualOrder: an order staff entered takes its stock and gets an invoice number, like an online one
export const confirmManualOrder = onCall({ ...appCheckOptions }, async (request) => {
  try {
    const by = await requireOrderStaff(request, 'Your role cannot create orders.');
    const orderId = String(request.data?.orderId || '');
    if (!/^[A-Za-z0-9-]{3,60}$/.test(orderId)) throw new HttpsError('invalid-argument', 'Missing order number.');
    const snap = await db.collection(ORDERS).doc(orderId).get();
    if (!snap.exists) throw new HttpsError('failed-precondition', 'Order not found.');
    const order = snap.data();
    if (order.source !== 'admin' || order.status === 'cancelled') throw new HttpsError('failed-precondition', 'Only an order entered by staff can be confirmed here.');
    const { order: confirmed } = await finalizeOrder(db, orderId, {
      paymentStatus: order.paymentStatus, status: order.status, timelineText: `Order entered by ${by}. Stock updated.`
    });
    return { invoiceNumber: confirmed.invoiceNumber };
  } catch (err) {
    throw toHttpsError(err);
  }
});

// cancelOrder: cancels a confirmed order and returns its stock
export const cancelOrder = onCall({ ...appCheckOptions }, async (request) => {
  try {
    const by = await requireOrderStaff(request, 'Your role cannot cancel orders.');
    const orderId = request.data?.orderId;
    if (typeof orderId !== 'string' || !/^[A-Za-z0-9-]{3,60}$/.test(orderId)) throw new HttpsError('invalid-argument', 'Missing order number.');
    const result = await cancelConfirmedOrder(db, orderId, { by });
    if (result.error) throw new HttpsError('failed-precondition', result.error);
    return result;
  } catch (err) {
    throw toHttpsError(err);
  }
});

// refundRazorpayPayment

export const refundRazorpayPayment = onCall({ secrets: [RAZORPAY_KEY_SECRET], ...appCheckOptions }, async (request) => {
  try {
    const email = await requireOrderStaff(request, 'Your role cannot issue refunds.');

    const { orderId, amount } = request.data || {};
    const orderRef = db.collection(ORDERS).doc(String(orderId || ''));
    const snap = await orderRef.get();
    if (!snap.exists) throw new HttpsError('not-found', 'Order not found.');
    const order = snap.data();

    if (!order.razorpayPaymentId || !['paid', 'partially_refunded'].includes(order.paymentStatus)) {
      throw new HttpsError('failed-precondition', 'Only paid Razorpay orders can be refunded here.');
    }

    const totalPaise = Number(order.totalPaise) || Math.round(Number(order.total) * 100);
    const refundedPaise = Number(order.refundedPaise) || 0;
    const remainingPaise = totalPaise - refundedPaise;
    const amountPaise = amount == null || amount === '' ? remainingPaise : Math.round(Number(amount) * 100);
    if (!Number.isInteger(amountPaise) || amountPaise < 100 || amountPaise > remainingPaise) {
      throw new HttpsError('invalid-argument', `Refund must be between ₹1 and ₹${remainingPaise / 100}.`);
    }

    const { keyId, keySecret } = keys();
    const refund = await razorpay.refundPayment({
      keyId, keySecret,
      paymentId: order.razorpayPaymentId,
      amountPaise,
      notes: { orderId: order.id, by: email }
    });

    const newRefunded = refundedPaise + amountPaise;
    const paymentStatus = newRefunded >= totalPaise ? 'refunded' : 'partially_refunded';
    await orderRef.update({
      paymentStatus,
      refundedPaise: newRefunded,
      refunds: FieldValue.arrayUnion({
        id: refund.id, amount: amountPaise / 100, status: refund.status || null,
        at: new Date().toISOString(), by: email
      }),
      timeline: FieldValue.arrayUnion({
        time: nowStamp(),
        text: `Refund of ₹${(amountPaise / 100).toLocaleString('en-IN')} sent to Razorpay (${refund.id}) by ${email}.`
      })
    });

    return { refundId: refund.id, amount: amountPaise / 100, paymentStatus };
  } catch (err) {
    if (err instanceof HttpsError) throw err;
    logger.error('Razorpay refund failed', err.message);
    throw new HttpsError('failed-precondition', err.status
      ? `Razorpay refused the refund: ${err.razorpay?.description || `error ${err.status}`}`
      : 'The refund was not confirmed. Check this payment in your Razorpay dashboard before you try again.');
  }
});

// ---------------------------------------------------------------------------
// trackOrder: public order tracking (order number + checkout phone number)
// ---------------------------------------------------------------------------
export const trackOrder = onCall({ ...appCheckOptions }, async (request) => {
  const { orderId, phone } = request.data || {};
  if (typeof orderId !== 'string' || typeof phone !== 'string' || orderId.length > 60 || phone.length > 20) {
    throw new HttpsError('invalid-argument', 'Enter your order number and the phone number used at checkout.');
  }
  const view = await lookupOrderForTracking(db, { orderId, phone });
  if (!view) {
    throw new HttpsError('not-found', 'No order matches that order number and phone number.');
  }
  return view;
});

// ---------------------------------------------------------------------------
// cleanupAbandonedOrders: every 30 minutes, cancel online orders left unpaid for longer than
// ABANDONED_ORDER_MINUTES (default 120). Orders Razorpay reports as paid are confirmed instead.
// ---------------------------------------------------------------------------
const ABANDONED_ORDER_MINUTES = defineInt('ABANDONED_ORDER_MINUTES', {
  default: 120,
  description: 'Minutes an online order may stay unpaid before it is cancelled automatically'
});

export const cleanupAbandonedOrdersJob = onSchedule({
  schedule: 'every 30 minutes',
  timeZone: 'Asia/Kolkata',
  secrets: [RAZORPAY_KEY_SECRET],
  retryCount: 0 // the next run picks up anything missed
}, async () => {
  const maxAgeMinutes = Math.max(30, ABANDONED_ORDER_MINUTES.value()); // never cancel within 30 minutes
  const { keyId, keySecret } = keys();
  const summary = await cleanupAbandonedOrders(db, {
    maxAgeMinutes,
    fetchPayments: (razorpayOrderId) => razorpay.fetchOrderPayments({ keyId, keySecret, razorpayOrderId }),
    logger
  });
  if (summary.checked > 0) logger.info('Abandoned order cleanup', summary);
});
