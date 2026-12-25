import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORDER_STEPS, orderStage, paymentLabel, orderDate, sameOrderId } from '../../src/orders.js';
import { trackingStage, trackingView } from '../src/tracking.js';

test('account and tracking pages show the same stage as the server', () => {
  for (const status of ['awaiting_payment', 'pending', 'processing', 'shipped', 'delivered', 'fulfilled', 'cancelled']) {
    assert.equal(orderStage({ status }), trackingStage({ status }));
    assert.equal(orderStage(trackingView({ id: 'A', status })), trackingStage({ status }));
  }
  assert.deepEqual(ORDER_STEPS, trackingView({ status: 'pending' }).steps);
});

test('payment wording', () => {
  assert.equal(paymentLabel({ paymentStatus: 'pending', paymentMethod: 'cod' }), 'Pay on delivery');
  assert.equal(paymentLabel({ paymentStatus: 'pending', paymentMethod: 'cod', status: 'cancelled' }), 'Not paid');
  assert.equal(paymentLabel({ paymentStatus: 'pending', paymentMethod: 'upi' }), 'Payment to be confirmed');
  assert.equal(paymentLabel({ paymentStatus: 'paid' }), 'Paid');
});

test('order numbers and dates', () => {
  assert.ok(sameOrderId(' #ac-10001', 'AC-10001'));
  assert.ok(!sameOrderId('', ''));
  assert.equal(orderDate({}), '');
  assert.match(orderDate({ date: '2026-07-14' }), /14 Jul 2026/);
});
