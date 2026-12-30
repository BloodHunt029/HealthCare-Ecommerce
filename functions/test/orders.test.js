import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeFirestore } from './fakeFirestore.js';
import { loadProducts, createOrderDoc, finalizeOrder, cancelConfirmedOrder, findOrderByRazorpayOrderId, publicOrderSummary } from '../src/orders.js';
import { financialYear } from '../src/pricing.js';

const seed = () => new FakeFirestore({
  'healthcare_products/bed': { id: 'bed', title: 'Hospital Bed', price: 48500, stock: 3 },
  'healthcare_products/cane': { id: 'cane', title: 'Quad Cane', price: 1350, stock: 5 },
  'healthcare_products/walker': { id: 'walker', title: 'Walker', price: 2450 },
  // old list: still holds a stale price and a deleted product, and must never be used
  'healthcare_store/aeon_products': { data: [
    { id: 'bed', title: 'OLD bed copy', price: 1, stock: 99 },
    { id: 'deleted', title: 'Deleted product', price: 999, stock: 5 }
  ] },
  'healthcare_store/aeon_discounts': { data: [{ code: 'WELCOME10', discountType: 'percentage', value: 10, active: true, usageCount: 2 }] },
  'healthcare_store/aeon_customers': { data: [{ id: 'c1', name: 'Asha', phone: '+91 98402 23344', ordersCount: 1, totalSpent: 1000 }] }
});

const baseOrder = (overrides = {}) => ({
  customerName: 'Asha', customerPhone: '+919840223344', customerEmail: null,
  shippingAddress: { city: 'Chennai' },
  items: [{ id: 'bed', qty: 1, price: 48500 }, { id: 'cane', qty: 2, price: 1350 }, { id: 'walker', qty: 1, price: 2450 }],
  total: 53650, totalPaise: 5365000, couponCode: null,
  paymentMethod: 'razorpay', paymentStatus: 'awaiting_payment', status: 'awaiting_payment',
  timelineText: 'Order created.',
  ...overrides
});

test('loadProducts uses product documents only, never the old list', async () => {
  const db = seed();
  const products = await loadProducts(db, ['bed', 'cane', 'ghost', 'deleted']);
  assert.equal(products.get('bed').price, 48500);
  assert.equal(products.get('cane').title, 'Quad Cane');
  assert.equal(products.has('ghost'), false);
  assert.equal(products.has('deleted'), false);
});

test('createOrderDoc assigns sequential ids', async () => {
  const db = seed();
  const a = await createOrderDoc(db, baseOrder());
  const b = await createOrderDoc(db, baseOrder());
  assert.equal(a.id, 'AC-10001');
  assert.equal(b.id, 'AC-10002');
  assert.equal(db.data('healthcare_orders/AC-10001').timeline[0].text, 'Order created.');
  assert.equal(db.data('healthcare_orders/AC-10001').timelineText, undefined);
});

test('finalizeOrder reduces stock, updates customer, assigns invoice, and runs only once', async () => {
  const db = seed();
  const order = await createOrderDoc(db, baseOrder({ couponCode: 'WELCOME10' }));

  const first = await finalizeOrder(db, order.id, { paymentStatus: 'paid', paymentFields: { razorpayPaymentId: 'pay_1' }, timelineText: 'Paid.' });
  assert.equal(first.alreadyFinalized, false);

  assert.equal(db.data('healthcare_products/bed').stock, 2);
  const { changedAt, ...cane } = db.data('healthcare_products/cane');
  assert.deepEqual(cane, { id: 'cane', title: 'Quad Cane', price: 1350, stock: 3 });
  assert.ok(changedAt instanceof Date, 'shoppers are told about the new stock');
  // product without tracked stock is left alone
  assert.deepEqual(db.data('healthcare_products/walker'), { id: 'walker', title: 'Walker', price: 2450 });

  assert.equal(db.data('healthcare_store/aeon_discounts').data[0].usageCount, 3);
  const customers = db.data('healthcare_store/aeon_customers').data;
  assert.equal(customers.length, 1);
  assert.equal(customers[0].ordersCount, 2);
  assert.equal(customers[0].totalSpent, 54650);

  const saved = db.data(`healthcare_orders/${order.id}`);
  assert.equal(saved.paymentStatus, 'paid');
  assert.equal(saved.status, 'pending');
  assert.equal(saved.razorpayPaymentId, 'pay_1');
  assert.equal(saved.invoiceNumber, `INV/${financialYear()}/00001`);
  assert.ok(saved.finalizedAt);

  // Second call (e.g. webhook after the browser callback) changes nothing
  const second = await finalizeOrder(db, order.id, { paymentStatus: 'paid', timelineText: 'Paid again.' });
  assert.equal(second.alreadyFinalized, true);
  assert.equal(db.data('healthcare_products/bed').stock, 2);
  assert.equal(db.data('healthcare_store/aeon_discounts').data[0].usageCount, 3);
  assert.equal(db.data(`healthcare_orders/${order.id}`).timeline.length, saved.timeline.length);
});

test('finalizeOrder adds new customers, numbers invoices in sequence and flags stock shortfalls', async () => {
  const db = seed();
  const a = await createOrderDoc(db, baseOrder({ customerName: 'New Person', customerPhone: '+919999999999', items: [{ id: 'bed', qty: 5, price: 48500 }] }));
  const b = await createOrderDoc(db, baseOrder({ paymentMethod: 'cod' }));
  await finalizeOrder(db, a.id, { paymentStatus: 'paid', timelineText: 'Paid.' });
  await finalizeOrder(db, b.id, { paymentStatus: 'pending', timelineText: 'COD.' });

  assert.equal(db.data('healthcare_products/bed').stock, 0);
  const savedA = db.data(`healthcare_orders/${a.id}`);
  assert.match(savedA.timeline.at(-1).text, /Stock shortfall/);
  assert.equal(db.data(`healthcare_orders/${b.id}`).invoiceNumber, `INV/${financialYear()}/00002`);
  assert.equal(db.data(`healthcare_orders/${b.id}`).paymentStatus, 'pending');
  assert.equal(db.data('healthcare_store/aeon_customers').data.length, 2);
});

test('cancelling puts back exactly the stock that was taken, once', async () => {
  const db = seed();
  await db.collection('healthcare_products').doc('lamp').set({ id: 'lamp', title: 'Lamp', price: 500, stock: -1, inventoryPolicy: 'continue' });
  // 5 beds ordered with 3 in stock; the lamp is on backorder; the walker has no tracked stock
  const order = await createOrderDoc(db, baseOrder({ items: [{ id: 'bed', qty: 5 }, { id: 'lamp', qty: 2 }, { id: 'walker', qty: 1 }] }));
  assert.match((await cancelConfirmedOrder(db, order.id, { by: 'a@b.c' })).error, /waiting for payment/);

  await finalizeOrder(db, order.id, { paymentStatus: 'pending', timelineText: 'COD.' });
  assert.equal(db.data('healthcare_products/bed').stock, 0);
  assert.equal(db.data('healthcare_products/lamp').stock, -3);

  assert.deepEqual(await cancelConfirmedOrder(db, order.id, { by: 'a@b.c' }), { ok: true });
  assert.equal(db.data('healthcare_products/bed').stock, 3);
  assert.equal(db.data('healthcare_products/lamp').stock, -1);
  assert.equal(db.data('healthcare_products/walker').stock, undefined);
  assert.equal(db.data(`healthcare_orders/${order.id}`).status, 'cancelled');

  assert.match((await cancelConfirmedOrder(db, order.id, { by: 'a@b.c' })).error, /already cancelled/);
  assert.equal(db.data('healthcare_products/bed').stock, 3);
});

test('delivered and unknown orders cannot be cancelled', async () => {
  const db = seed();
  const order = await createOrderDoc(db, baseOrder());
  await finalizeOrder(db, order.id, { paymentStatus: 'paid', timelineText: 'Paid.' });
  await db.collection('healthcare_orders').doc(order.id).update({ status: 'fulfilled' });
  assert.match((await cancelConfirmedOrder(db, order.id, { by: 'x' })).error, /delivered/);
  assert.match((await cancelConfirmedOrder(db, 'AC-1', { by: 'x' })).error, /not found/);
  assert.equal(db.data('healthcare_products/bed').stock, 2);
});

test('findOrderByRazorpayOrderId and publicOrderSummary', async () => {
  const db = seed();
  const order = await createOrderDoc(db, baseOrder());
  await db.collection('healthcare_orders').doc(order.id).update({ razorpayOrderId: 'order_RZP1' });
  const found = await findOrderByRazorpayOrderId(db, 'order_RZP1');
  assert.equal(found.order.id, order.id);
  assert.equal(await findOrderByRazorpayOrderId(db, 'order_NOPE'), null);
  const summary = publicOrderSummary({ ...found.order, internalNote: 'x' });
  assert.equal(summary.internalNote, undefined);
  assert.equal(summary.total, 53650);
});

test('cancelling undoes the coupon use and the customer totals, once', async () => {
  const db = seed();
  const order = await createOrderDoc(db, baseOrder({ couponCode: 'WELCOME10', total: 500 }));
  await finalizeOrder(db, order.id, { paymentStatus: 'pending', timelineText: 'Confirmed.' });
  const read = async (key) => (await db.collection('healthcare_store').doc(key).get()).data().data[0];
  assert.equal((await read('aeon_discounts')).usageCount, 3);
  assert.equal((await read('aeon_customers')).ordersCount, 2);
  await cancelConfirmedOrder(db, order.id, { by: 'staff' });
  await cancelConfirmedOrder(db, order.id, { by: 'staff' }).catch(() => {});
  assert.equal((await read('aeon_discounts')).usageCount, 2);
  const c = await read('aeon_customers');
  assert.deepEqual([c.ordersCount, c.totalSpent], [1, 1000]);
});
