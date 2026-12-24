import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeFirestore } from './fakeFirestore.js';
import { phonesMatch, normalizeOrderId, trackingStage, lookupOrderForTracking } from '../src/tracking.js';

const order = {
  id: 'AC-10001', customerName: 'Priya Ramesh Kumar', customerPhone: '+919840012345', customerEmail: 'p@example.com',
  status: 'shipped', paymentStatus: 'paid', paymentMethod: 'razorpay', total: 2850, razorpayPaymentId: 'pay_secret',
  items: [{ title: 'Quad Cane', qty: 2, price: 1350 }],
  shippingAddress: { address: '12 Secret Street', city: 'Chennai', pincode: '600090' },
  timeline: [{ time: 'x', text: 'Stock shortfall internal note' }]
};
const db = () => new FakeFirestore({ 'healthcare_orders/AC-10001': order });

test('phonesMatch compares the last 10 digits', () => {
  assert.equal(phonesMatch('+91 98400 12345', '9840012345'), true);
  assert.equal(phonesMatch('+919840012345', '09840012345'), true);
  assert.equal(phonesMatch('+919840012345', '9840012346'), false);
  assert.equal(phonesMatch('', ''), false);
  assert.equal(phonesMatch('12345', '12345'), false);
});

test('normalizeOrderId trims, strips # and rejects junk', () => {
  assert.equal(normalizeOrderId(' #ac-10001 '), 'AC-10001');
  assert.equal(normalizeOrderId('../etc'), null);
  assert.equal(normalizeOrderId('a/b'), null);
});

test('trackingStage maps statuses to customer steps', () => {
  assert.equal(trackingStage({ status: 'pending' }), 'confirmed');
  assert.equal(trackingStage({ status: 'shipped' }), 'shipped');
  assert.equal(trackingStage({ status: 'fulfilled' }), 'delivered');
  assert.equal(trackingStage({ status: 'cancelled' }), 'cancelled');
  assert.equal(trackingStage({ status: 'awaiting_payment' }), 'placed');
});

test('lookup returns a reduced view only when the phone matches', async () => {
  const view = await lookupOrderForTracking(db(), { orderId: 'ac-10001', phone: '98400 12345' });
  assert.equal(view.id, 'AC-10001');
  assert.equal(view.stage, 'shipped');
  assert.equal(view.customerName, 'Priya R. K.');
  assert.deepEqual(view.items, [{ title: 'Quad Cane', qty: 2, variant: null }]);
  assert.equal(view.deliveryCity, 'Chennai');
  const json = JSON.stringify(view);
  for (const secret of ['Secret Street', 'pay_secret', 'p@example.com', 'shortfall', '9840012345']) {
    assert.equal(json.includes(secret), false, `leaked ${secret}`);
  }
});

test('wrong phone and unknown order look the same', async () => {
  assert.equal(await lookupOrderForTracking(db(), { orderId: 'AC-10001', phone: '9999999999' }), null);
  assert.equal(await lookupOrderForTracking(db(), { orderId: 'AC-99999', phone: '9840012345' }), null);
  assert.equal(await lookupOrderForTracking(db(), { orderId: 'AC-10001', phone: '123' }), null);
});
