import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as server from '../src/pricing.js';
import * as site from '../../src/cart.js';
import { trackingView } from '../src/tracking.js';
import { paymentLabel, stageLabel } from '../../src/orders.js';
import { buildOrderMessage, messageTypes } from '../../src/whatsappMessages.js';
import { isInterState } from '../../src/tax.js';

const customer = { name: 'Asha', phone: '9876543210' };

test('the site and the server offer pickup from the same place', () => {
  for (const settings of [undefined, {}, { enablePickup: false }, { pickupAddress: '' }, { pickupAddress: ' 1 High Rd ' }]) {
    assert.equal(site.pickupPlace(settings), server.pickupPlace(settings));
  }
  assert.equal(server.pickupPlace({}), 'Maduravoyal, Chennai');
  assert.equal(server.pickupPlace({ enablePickup: false, pickupAddress: 'x' }), '');
});

test('pickup needs no address and uses the shop address, never one sent by the browser', () => {
  const d = server.validateCheckoutDetails({ customer, deliveryMethod: 'pickup', shippingAddress: { address: 'elsewhere', pincode: '110001' } }, { pickupAddress: '1 High Rd' });
  assert.equal(d.deliveryMethod, 'pickup');
  assert.deepEqual(d.shippingAddress, { name: 'Asha', phone: '+919876543210', address: '1 High Rd', city: '', pincode: '' });
  assert.throws(() => server.validateCheckoutDetails({ customer, deliveryMethod: 'pickup' }, { enablePickup: false }), /not available/);
  assert.throws(() => server.validateCheckoutDetails({ customer }, {}), /delivery address/);
  assert.equal(site.checkoutErrors({ ...customer, pickup: true }).address, undefined);
  assert.ok(site.checkoutErrors({ ...customer, pickup: false }).address);
});

test('pickup has no delivery fee, on the site and on the server', () => {
  const settings = { freeShippingThreshold: 2000 };
  for (const pickup of [true, false]) {
    const order = server.priceOrder({ items: [{ id: 'a', qty: 1 }], products: { a: { title: 'A', price: 500, stock: 5 } }, discounts: [], settings, pickup });
    assert.equal(order.shippingFee, pickup ? 0 : 150);
    assert.equal(site.cartTotals([{ lineTotal: 500 }], settings, null, pickup).total, order.total);
  }
});

test('customers and staff read pickup wording', () => {
  const order = { id: 'AC-1', customerName: 'Asha', items: [], total: 500, status: 'shipped', deliveryMethod: 'pickup', paymentMethod: 'cod', paymentStatus: 'pending', shippingAddress: { address: '1 High Rd' } };
  assert.equal(paymentLabel(order), 'Pay at pickup');
  assert.equal(stageLabel(order, 'shipped'), 'Ready to collect');
  assert.equal(stageLabel({}, 'shipped'), 'Shipped');
  assert.equal(trackingView(order).pickupAddress, '1 High Rd');
  assert.equal(trackingView({ ...order, deliveryMethod: 'delivery' }).pickupAddress, null); // a home address stays private
  assert.ok(!('out_for_delivery' in messageTypes(order)));
  for (const type of ['confirmed', 'shipped', 'delivered']) assert.doesNotMatch(buildOrderMessage(order, type), /deliver|shipped|courier|dispatch/i);
  assert.match(buildOrderMessage(order, 'shipped'), /ready to collect[^]*1 High Rd/);
  assert.equal(isInterState(order, { gstNumber: '33AAAAA0000A1Z5' }), false);
});
