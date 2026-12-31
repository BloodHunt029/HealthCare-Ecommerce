// Firestore operations for orders (Admin SDK: bypasses security rules, so validate everything here).
import { FieldValue } from 'firebase-admin/firestore';
import { financialYear, formatInvoiceNumber } from './pricing.js';

export const ORDERS = 'healthcare_orders';
export const PRODUCTS = 'healthcare_products';
export const STORE = 'healthcare_store';
export const COUNTERS = 'healthcare_counters';

const ORDER_SEQ_START = 10001;

// The server's clock is UTC; the store works on Indian time (see src/time.js)
const inIndia = (date = new Date()) => new Date(date.getTime() + 330 * 60 * 1000);
const nowStamp = () => inIndia().toISOString().replace('T', ' ').substring(0, 16);

const phoneKey = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const customerIndex = (customers, order) => {
  const phone = phoneKey(order.customerPhone);
  const email = String(order.customerEmail || '').toLowerCase();
  return customers.findIndex(c =>
    (phone && phoneKey(c?.phone) === phone) || (email && String(c?.email || '').toLowerCase() === email));
};

const storeData = (snap) => (snap?.exists ? snap.data()?.data : undefined);

/**
 * Trusted product data for the given ids, from healthcare_products only. The old aeon_products
 * list is ignored: it still holds deleted products and placeholder prices.
 */
export async function loadProducts(db, ids) {
  const unique = [...new Set(ids.map(String))];
  const products = new Map();

  const snaps = unique.length ? await db.getAll(...unique.map(id => db.collection(PRODUCTS).doc(id))) : [];
  snaps.forEach((snap, i) => {
    if (snap.exists) products.set(unique[i], { id: unique[i], ...snap.data() });
  });
  return products;
}

export async function loadStoreDoc(db, key, fallback) {
  const data = storeData(await db.collection(STORE).doc(key).get());
  return data === undefined ? fallback : data;
}

/** Create the order document with the next sequential id (AC-10001, AC-10002, ...). */
export async function createOrderDoc(db, orderFields) {
  const counterRef = db.collection(COUNTERS).doc('orders');
  return db.runTransaction(async (tx) => {
    const counterSnap = await tx.get(counterRef);
    const seq = counterSnap.exists ? Number(counterSnap.data().next) || ORDER_SEQ_START : ORDER_SEQ_START;
    const id = `AC-${seq}`;
    const now = new Date();
    const order = {
      id,
      date: inIndia(now).toISOString().split('T')[0],
      createdAt: now.toISOString(),
      ...orderFields,
      timeline: [{ time: nowStamp(), text: orderFields.timelineText || 'Order created.' }]
    };
    delete order.timelineText;
    tx.set(counterRef, { next: seq + 1 }, { merge: true });
    tx.set(db.collection(ORDERS).doc(id), order);
    return order;
  });
}

export async function findOrderByRazorpayOrderId(db, razorpayOrderId) {
  const q = await db.collection(ORDERS).where('razorpayOrderId', '==', razorpayOrderId).limit(1).get();
  return q.empty ? null : { ref: q.docs[0].ref, order: q.docs[0].data() };
}

/**
 * Confirm an order exactly once: reduce stock, count the coupon use, update the customer
 * record and assign a GST invoice number. Safe to call again (from the webhook and the
 * browser callback); the second call changes nothing.
 */
export async function finalizeOrder(db, orderId, { paymentStatus, status = 'pending', paymentFields = {}, timelineText }) {
  const orderRef = db.collection(ORDERS).doc(orderId);
  const fy = financialYear();
  const invoiceCounterRef = db.collection(COUNTERS).doc(`invoice_${fy}`);
  const discountsRef = db.collection(STORE).doc('aeon_discounts');
  const customersRef = db.collection(STORE).doc('aeon_customers');

  return db.runTransaction(async (tx) => {
    // ----- reads (all reads must come before writes in a transaction) -----
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw new Error(`Order ${orderId} not found`);
    const order = orderSnap.data();
    if (order.finalizedAt) return { order, alreadyFinalized: true };

    const qtyByProduct = new Map();
    (order.items || []).forEach(i => qtyByProduct.set(String(i.id), (qtyByProduct.get(String(i.id)) || 0) + (Number(i.qty) || 0)));
    const productIds = [...qtyByProduct.keys()];
    const productRefs = productIds.map(id => db.collection(PRODUCTS).doc(id));
    const productSnaps = productRefs.length ? await tx.getAll(...productRefs) : [];
    const discountsSnap = order.couponCode ? await tx.get(discountsRef) : null;
    const customersSnap = await tx.get(customersRef);
    const invoiceSnap = await tx.get(invoiceCounterRef);

    // ----- writes -----
    const shortfalls = [];
    const stockTaken = {}; // what actually left stock, so cancelling puts back exactly that
    productSnaps.forEach((snap, i) => {
      const id = productIds[i];
      const qty = qtyByProduct.get(id);
      const base = snap.exists ? snap.data() : null;
      if (!base || typeof base.stock !== 'number') return; // deleted product or untracked stock
      if (qty > base.stock) shortfalls.push(`${base.title || id} (ordered ${qty}, had ${base.stock})`);
      // Backorders may take stock below zero: the minus is what still has to be bought in
      const taken = base.inventoryPolicy === 'continue' ? qty : Math.min(qty, Math.max(0, base.stock));
      if (taken === 0) return;
      stockTaken[id] = taken;
      tx.update(productRefs[i], { stock: base.stock - taken, changedAt: new Date() }); // changedAt: shoppers see the new stock
    });

    if (discountsSnap) {
      const list = storeData(discountsSnap);
      if (Array.isArray(list)) {
        const updated = list.map(d => String(d?.code || '').toUpperCase() === order.couponCode
          ? { ...d, usageCount: (Number(d.usageCount) || 0) + 1 }
          : d);
        tx.set(discountsRef, { data: updated, updatedAt: new Date().toISOString() });
      }
    }

    const customers = Array.isArray(storeData(customersSnap)) ? [...storeData(customersSnap)] : [];
    const idx = customerIndex(customers, order);
    if (idx >= 0) {
      customers[idx] = {
        ...customers[idx],
        ordersCount: (Number(customers[idx].ordersCount) || 0) + 1,
        totalSpent: (Number(customers[idx].totalSpent) || 0) + (Number(order.total) || 0)
      };
    } else {
      customers.push({
        id: `c_${Date.now()}`,
        uid: order.customerUid || null,
        name: order.customerName,
        email: order.customerEmail || '',
        phone: order.customerPhone,
        location: order.shippingAddress?.city || '',
        ordersCount: 1,
        totalSpent: Number(order.total) || 0,
        tags: [order.source === 'storefront' ? 'Online Customer' : 'Phone order']
      });
    }
    tx.set(customersRef, { data: customers, updatedAt: new Date().toISOString() });

    const invoiceSeq = invoiceSnap.exists ? Number(invoiceSnap.data().next) || 1 : 1;
    tx.set(invoiceCounterRef, { next: invoiceSeq + 1 }, { merge: true });
    const invoiceNumber = formatInvoiceNumber(fy, invoiceSeq);

    const timeline = [...(order.timeline || []), { time: nowStamp(), text: timelineText }];
    if (shortfalls.length) {
      timeline.push({ time: nowStamp(), text: `⚠️ Stock shortfall, check before dispatch: ${shortfalls.join('; ')}` });
    }

    const updates = {
      ...paymentFields,
      paymentStatus,
      status, // 'pending': ready for fulfilment
      invoiceNumber,
      stockTaken,
      finalizedAt: new Date().toISOString(),
      timeline
    };
    tx.update(orderRef, updates);
    return { order: { ...order, ...updates }, alreadyFinalized: false };
  });
}

/**
 * Cancel a confirmed order and undo what confirming it did, exactly once: its stock, its coupon use
 * and its place in the customer's totals.
 * Refunds are separate (refundRazorpayPayment). Returns { ok } or { error } with a reason for staff.
 */
export async function cancelConfirmedOrder(db, orderId, { by }) {
  const orderRef = db.collection(ORDERS).doc(orderId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return { error: 'Order not found.' };
    const order = snap.data();
    if (order.status === 'cancelled') return { error: 'This order is already cancelled.' };
    if (!order.finalizedAt) return { error: 'This order is still waiting for payment. It is cancelled automatically if it stays unpaid.' };
    if (['delivered', 'fulfilled'].includes(order.status)) return { error: 'This order was already delivered.' };

    const taken = Object.entries(order.stockTaken || {});
    const refs = taken.map(([id]) => db.collection(PRODUCTS).doc(id));
    const products = refs.length ? await tx.getAll(...refs) : [];
    const discountsRef = db.collection(STORE).doc('aeon_discounts');
    const customersRef = db.collection(STORE).doc('aeon_customers');
    const discounts = order.couponCode ? storeData(await tx.get(discountsRef)) : null;
    const customers = storeData(await tx.get(customersRef));

    products.forEach((p, i) => {
      if (!p.exists || typeof p.data().stock !== 'number') return; // deleted, or stock no longer tracked
      tx.update(refs[i], { stock: p.data().stock + taken[i][1], changedAt: new Date() });
    });
    const updatedAt = new Date().toISOString();
    if (Array.isArray(discounts)) {
      tx.set(discountsRef, {
        data: discounts.map(d => (String(d?.code || '').toUpperCase() === order.couponCode
          ? { ...d, usageCount: Math.max(0, (Number(d.usageCount) || 0) - 1) } : d)),
        updatedAt
      });
    }
    const idx = Array.isArray(customers) ? customerIndex(customers, order) : -1;
    if (idx >= 0) {
      const c = customers[idx];
      const next = [...customers];
      next[idx] = {
        ...c,
        ordersCount: Math.max(0, (Number(c.ordersCount) || 0) - 1),
        totalSpent: Math.max(0, (Number(c.totalSpent) || 0) - (Number(order.total) || 0))
      };
      tx.set(customersRef, { data: next, updatedAt });
    }
    tx.update(orderRef, {
      status: 'cancelled',
      stockTaken: {},
      cancelledAt: new Date().toISOString(),
      cancelledBy: by,
      timeline: [...(order.timeline || []), { time: nowStamp(), text: `Order cancelled by ${by}. Stock returned.` }]
    });
    return { ok: true };
  });
}

/** Mark a Razorpay order's payment as failed (only while still awaiting payment). */
export async function markPaymentFailed(db, orderRef, reason) {
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    if (!snap.exists) return;
    const order = snap.data();
    if (order.finalizedAt || order.paymentStatus !== 'awaiting_payment') return;
    tx.update(orderRef, {
      paymentStatus: 'failed',
      timeline: FieldValue.arrayUnion({ time: nowStamp(), text: `Payment failed: ${reason || 'unknown reason'}` })
    });
  });
}

/** Fields of an order that are safe to return to the customer who placed it. */
export function publicOrderSummary(order) {
  return {
    id: order.id,
    date: order.date,
    createdAt: order.createdAt,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail || null,
    customerUid: order.customerUid || null,
    items: order.items,
    subtotal: order.subtotal,
    discountAmount: order.discountAmount,
    couponCode: order.couponCode || null,
    shippingFee: order.shippingFee,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    razorpayPaymentId: order.razorpayPaymentId || null,
    status: order.status,
    invoiceNumber: order.invoiceNumber || null,
    deliveryMethod: order.deliveryMethod || 'delivery',
    shippingAddress: order.shippingAddress,
    gstDetails: order.gstDetails || null,
    customerNote: order.customerNote || null,
    orderType: 'buy',
    timeline: order.timeline || []
  };
}

export { nowStamp };
