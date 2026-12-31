import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartLines, cartTotals, checkoutErrors, couponProblem, maxQuantity, mobileNumber, paymentMethods } from '../../src/cart.js';
import { priceOrder, validateCheckoutDetails, DEFAULT_SHIPPING_FEE, DEFAULT_FREE_SHIPPING_THRESHOLD, MAX_QTY } from '../src/pricing.js';
import * as cartRules from '../../src/cart.js';

const products = [
  { id: 'a', title: 'Mask', price: 90, stock: 50, status: 'Active' },
  { id: 'b', title: 'Walker', price: 1999.5, stock: 3, status: 'Active' },
  { id: 'c', title: 'Bed', price: 41000, status: 'Active' }
];
const coupons = [
  { code: 'TEN', discountType: 'percentage', value: 10, active: true },
  { code: 'ODD', discountType: 'percentage', value: 7.5, active: true },
  { code: 'FLAT', type: 'fixed', value: 500, isActive: true, minOrder: 1000 },
  { code: 'SHIP', discountType: 'freeship', active: true }
];

test('shopper totals always match the server', () => {
  const carts = [[['a', 1]], [['a', 7]], [['b', 1]], [['a', 1], ['b', 1]], [['c', 2], ['b', 3], ['a', 9]]];
  for (const settings of [{}, { freeShippingThreshold: '5000' }, { freeShippingThreshold: 3000, shippingFee: 80 }]) {
    for (const cart of carts) {
      const items = cart.map(([id, qty]) => ({ id, qty }));
      const lines = cartLines(items, products, true);
      for (const coupon of [null, ...coupons]) {
        const mine = cartTotals(lines, settings, coupon);
        if (coupon && couponProblem(coupon, mine.subtotal)) {
          assert.throws(() => priceOrder({ items, products: new Map(products.map(p => [p.id, p])), discounts: coupons, settings, couponCode: coupon.code }));
          continue;
        }
        const server = priceOrder({ items, products: new Map(products.map(p => [p.id, p])), discounts: coupons, settings, couponCode: coupon?.code });
        assert.deepEqual([mine.subtotal, mine.discount, mine.shipping, mine.total], [server.subtotal, server.discountAmount, server.shippingFee, server.total]);
      }
    }
  }
  assert.deepEqual([cartRules.DEFAULT_SHIPPING_FEE, cartRules.DEFAULT_FREE_SHIPPING_THRESHOLD, cartRules.MAX_QTY], [DEFAULT_SHIPPING_FEE, DEFAULT_FREE_SHIPPING_THRESHOLD, MAX_QTY]);
});

test('stock limits, shared across sizes, and current prices', () => {
  assert.equal(maxQuantity({ stock: 0, allowBackorder: true }), 0, 'the old flag was set on every product, so it is ignored');
  assert.equal(maxQuantity({ stock: 0, inventoryPolicy: 'deny' }), 0);
  assert.equal(maxQuantity({ stock: -2, inventoryPolicy: 'continue' }), MAX_QTY);
  assert.equal(maxQuantity({ stock: -2 }), 0);
  assert.equal(maxQuantity({}), 99);
  const lines = cartLines([{ id: 'b', qty: 2, variant: 'M', price: 1 }, { id: 'b', qty: 2, variant: 'L', price: 1 }], products, true);
  assert.equal(lines[0].price, 1999.5);
  assert.equal(lines[0].max, 1);
  assert.match(lines[0].problem, /Only 3 in stock/);
  assert.equal(cartLines([{ id: 'gone', qty: 1, price: 5 }], products, false)[0].problem, null);
  assert.match(cartLines([{ id: 'gone', qty: 1, price: 5 }], products, true)[0].problem, /No longer available/);
});

test('backorders: shopper and server agree on what can be ordered', () => {
  for (const stock of [-3, 0, 2, 50]) {
    for (const inventoryPolicy of ['continue', 'deny', undefined]) {
      const product = { id: 'x', title: 'X', price: 100, stock, inventoryPolicy, allowBackorder: true, status: 'Active' };
      const line = cartLines([{ id: 'x', qty: 5 }], [product], true)[0];
      const order = () => priceOrder({ items: [{ id: 'x', qty: 5 }], products: { x: product }, discounts: [], settings: {} });
      if (line.problem) assert.throws(order); else assert.doesNotThrow(order);
      assert.equal(line.backorder, inventoryPolicy === 'continue' && stock < 5);
    }
  }
});

test('coupons: inactive, unknown and used-up codes are refused', () => {
  assert.ok(couponProblem(undefined, 100));
  assert.ok(couponProblem({ code: 'X', active: false }, 100));
  assert.ok(couponProblem({ code: 'X', active: true, limit: 5, usageCount: 5 }, 100));
  assert.equal(couponProblem({ code: 'X', active: true }, 100), null);
});

test('a form the shopper can submit is accepted by the server', () => {
  const form = { name: 'Asha', phone: '+91 98402 23344', email: '', address: '1 Main St', city: 'Chennai', pincode: '600089', gst: true, gstCompany: 'Clinic', gstNumber: '33abcde1234f1z5' };
  assert.deepEqual(checkoutErrors(form), {});
  const ok = validateCheckoutDetails({
    customer: { name: form.name, phone: mobileNumber(form.phone), email: form.email },
    shippingAddress: form, gstDetails: { companyName: form.gstCompany, gstNumber: form.gstNumber }
  });
  assert.equal(ok.customer.phone, '+919840223344');
  assert.deepEqual(Object.keys(checkoutErrors({ gst: true, pincode: '' })).sort(), ['address', 'city', 'gstCompany', 'gstNumber', 'name', 'phone', 'pincode']);
  assert.equal(mobileNumber('09840223344'), '9840223344');
  assert.equal(mobileNumber('12345'), '');
});

test('the demo UPI ID is never offered', () => {
  const ids = (s) => paymentMethods(s).map(m => m.id);
  assert.deepEqual(ids({ upiId: 'aeoncare@okicici' }), ['razorpay', 'cod']);
  assert.deepEqual(ids({ upiId: 'shop@bank', enableCod: false }), ['razorpay', 'upi']);
});

test('lower prices for larger quantities: shopper and server agree, sizes count together', () => {
  const gloves = { id: 'g', title: 'Gloves', price: 100.5, stock: 60, status: 'Active', bulkPrices: [{ qty: 10, off: 12.25 }, { qty: 5, off: 5 }] };
  const sized = { id: 's', title: 'Diaper', price: 280, stock: 60, status: 'Active', optionName: 'Size', bulkPrices: [{ qty: 4, off: 20 }],
    options: [{ name: 'M', price: 280 }, { name: 'L', price: 300 }, { name: 'Tiny', price: 15 }] };
  const both = (items, coupon = null) => {
    const lines = cartLines(items, [gloves, sized], true);
    const mine = cartTotals(lines, {}, coupon);
    const server = priceOrder({ items, products: { g: gloves, s: sized }, discounts: coupons, settings: {}, couponCode: coupon?.code });
    assert.deepEqual([mine.subtotal, mine.discount, mine.shipping, mine.total], [server.subtotal, server.discountAmount, server.shippingFee, server.total]);
    assert.deepEqual(lines.map(l => [l.price, l.lineTotal]), server.items.map(i => [i.price, i.lineTotal]));
    return lines;
  };
  assert.equal(both([{ id: 'g', qty: 4 }])[0].price, 100.5);
  assert.deepEqual(both([{ id: 'g', qty: 4 }])[0].nextPrice, { more: 1, price: 95.5 });
  assert.equal(both([{ id: 'g', qty: 5 }])[0].price, 95.5);
  assert.equal(both([{ id: 'g', qty: 11 }], coupons[1])[0].price, 88.25);
  assert.deepEqual(both([{ id: 's', qty: 2, variant: 'M' }, { id: 's', qty: 2, variant: 'L' }]).map(l => l.price), [260, 280]);
  assert.equal(both([{ id: 's', qty: 4, variant: 'Tiny' }])[0].price, 15, 'never free or below zero');
  for (const bulkPrices of [null, 'x', [null], [{ qty: 1, off: 5 }], [{ qty: '5', off: 5 }], [{ qty: 5, off: -5 }], [{ qty: 5 }]]) {
    const odd = { ...gloves, bulkPrices };
    assert.equal(cartLines([{ id: 'g', qty: 20 }], [odd], true)[0].price, 100.5);
    assert.equal(priceOrder({ items: [{ id: 'g', qty: 20 }], products: { g: odd }, discounts: [], settings: {} }).items[0].price, 100.5);
  }
  // Only a quantity that is in stock is suggested
  assert.equal(cartLines([{ id: 'g', qty: 4 }], [{ ...gloves, stock: 4 }], true)[0].nextPrice, null);
});

test('the order note is trimmed, limited and optional', () => {
  const customer = { name: 'Asha', phone: '9840223344' };
  const shippingAddress = { address: '1 Road', city: 'Chennai', pincode: '600001' };
  const note = (customerNote) => validateCheckoutDetails({ customer, shippingAddress, customerNote }).customerNote;
  assert.equal(note('  Call first\nSecond floor '), 'Call first\nSecond floor');
  assert.equal(note(undefined), null);
  assert.equal(note('   '), null);
  assert.equal(note('x'.repeat(900)).length, 300);
});
