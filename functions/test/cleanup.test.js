import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeFirestore } from './fakeFirestore.js';
import { cleanupAbandonedOrders, isAbandoned, paymentOutcome } from '../src/cleanup.js';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const hoursAgo = (h) => new Date(NOW.getTime() - h * 3600 * 1000).toISOString();
const silent = { error() {} };

const order = (id, overrides = {}) => ({
  id, createdAt: hoursAgo(3), paymentStatus: 'awaiting_payment', status: 'awaiting_payment',
  razorpayOrderId: `order_${id}`, total: 1500, totalPaise: 150000,
  customerName: 'Asha', customerPhone: '+919840223344',
  items: [{ id: 'cane', qty: 1, price: 1350 }], timeline: [{ time: 't0', text: 'Order created.' }],
  ...overrides
});

const seed = (orders) => new FakeFirestore({
  'healthcare_products/cane': { id: 'cane', title: 'Quad Cane', price: 1350, stock: 5 },
  'healthcare_store/aeon_customers': { data: [] },
  ...Object.fromEntries(orders.map(o => [`healthcare_orders/${o.id}`, o]))
});

test('isAbandoned only matches old, unpaid, unconfirmed orders', () => {
  const cutoff = hoursAgo(2);
  assert.equal(isAbandoned(order('a'), cutoff), true);
  assert.equal(isAbandoned(order('b', { paymentStatus: 'failed' }), cutoff), true);
  assert.equal(isAbandoned(order('c', { createdAt: hoursAgo(1) }), cutoff), false);
  assert.equal(isAbandoned(order('d', { paymentStatus: 'paid' }), cutoff), false);
  assert.equal(isAbandoned(order('e', { finalizedAt: hoursAgo(2.5) }), cutoff), false);
  assert.equal(isAbandoned(order('f', { paymentStatus: 'pending' }), cutoff), false); // COD / UPI
});

test('paymentOutcome', () => {
  assert.equal(paymentOutcome([], 100).action, 'cancel');
  assert.equal(paymentOutcome([{ status: 'failed' }], 100).action, 'cancel');
  assert.equal(paymentOutcome([{ status: 'authorized', amount: 100 }], 100).action, 'wait');
  assert.equal(paymentOutcome([{ status: 'failed' }, { status: 'captured', amount: 100, id: 'pay_1' }], 100).action, 'confirm');
  assert.equal(paymentOutcome([{ status: 'captured', amount: 90 }], 100).action, 'review');
});

test('cancels unpaid orders, confirms paid ones, waits on authorized, flags mismatches', async () => {
  const db = seed([
    order('UNPAID'),
    order('FAILED', { paymentStatus: 'failed' }),
    order('NO_RZP', { razorpayOrderId: undefined, paymentStatus: 'failed' }),
    order('PAID_LATE'),
    order('AUTH'),
    order('MISMATCH'),
    order('FRESH', { createdAt: hoursAgo(0.5) }),
    order('COD', { paymentStatus: 'pending', status: 'pending', paymentMethod: 'cod' })
  ]);
  const payments = {
    order_PAID_LATE: [{ id: 'pay_late', status: 'captured', amount: 150000, created_at: 1766570000 }],
    order_AUTH: [{ id: 'pay_auth', status: 'authorized', amount: 150000 }],
    order_MISMATCH: [{ id: 'pay_mm', status: 'captured', amount: 100 }]
  };
  const asked = [];
  const summary = await cleanupAbandonedOrders(db, {
    now: NOW, maxAgeMinutes: 120, logger: silent,
    fetchPayments: async (id) => { asked.push(id); return payments[id] || []; }
  });

  assert.deepEqual(summary, { checked: 6, cancelled: 3, confirmed: 1, waiting: 1, review: 1, errors: 0 });
  assert.ok(!asked.includes(undefined)); // orders without a Razorpay order are not looked up

  for (const id of ['UNPAID', 'FAILED', 'NO_RZP']) {
    const o = db.data(`healthcare_orders/${id}`);
    assert.equal(o.status, 'cancelled');
    assert.equal(o.paymentStatus, 'expired');
    assert.match(o.timeline.at(-1).text, /Cancelled automatically/);
  }

  const late = db.data('healthcare_orders/PAID_LATE');
  assert.equal(late.paymentStatus, 'paid');
  assert.equal(late.razorpayPaymentId, 'pay_late');
  assert.ok(late.invoiceNumber);
  assert.equal(db.data('healthcare_products/cane').stock, 4); // only the confirmed order took stock

  assert.equal(db.data('healthcare_orders/AUTH').paymentStatus, 'awaiting_payment');
  assert.equal(db.data('healthcare_orders/MISMATCH').needsReview, true);
  assert.equal(db.data('healthcare_orders/MISMATCH').status, 'awaiting_payment');
  assert.equal(db.data('healthcare_orders/FRESH').status, 'awaiting_payment');
  assert.equal(db.data('healthcare_orders/COD').status, 'pending');
});

test('a Razorpay lookup error skips that order and continues', async () => {
  const db = seed([order('BROKEN'), order('OK')]);
  const summary = await cleanupAbandonedOrders(db, {
    now: NOW, maxAgeMinutes: 120, logger: silent,
    fetchPayments: async (id) => { if (id === 'order_BROKEN') throw new Error('timeout'); return []; }
  });
  assert.equal(summary.errors, 1);
  assert.equal(summary.cancelled, 1);
  assert.equal(db.data('healthcare_orders/BROKEN').status, 'awaiting_payment');
  assert.equal(db.data('healthcare_orders/OK').status, 'cancelled');
});

test('running again changes nothing', async () => {
  const db = seed([order('UNPAID')]);
  const opts = { now: NOW, maxAgeMinutes: 120, logger: silent, fetchPayments: async () => [] };
  await cleanupAbandonedOrders(db, opts);
  const second = await cleanupAbandonedOrders(db, opts);
  assert.equal(second.checked, 0);
});
