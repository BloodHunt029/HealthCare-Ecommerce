import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, invoiceTax, isInterState, productTax } from '../../src/tax.js';
import { withoutCost } from '../../src/catalog.js';
import { priceOrder } from '../src/pricing.js';

const settings = { taxRate: 12, gstNumber: '33AAAAA0000A1Z5', state: 'Tamil Nadu' };
const chennai = { pincode: '600089' };

test('each product uses its own rate; the store default fills the gap; 0% counts as a rate', () => {
  assert.deepEqual(productTax({ gstRate: 5, hsnCode: ' 8713 ' }, settings), { gstRate: 5, hsnCode: '8713' });
  assert.equal(productTax({ gstRate: 0 }, settings).gstRate, 0);
  assert.equal(productTax({ gstRate: null }, settings).gstRate, 12);
});

test('tax is taken out of the GST-inclusive price', () => {
  const t = invoiceTax({ items: [{ id: 'a', price: 1050, qty: 1 }], total: 1050, shippingAddress: chennai }, [{ id: 'a', gstRate: 5 }], settings);
  assert.deepEqual(t.rates, [{ gstRate: 5, taxable: 1000, tax: 50 }]);
  assert.equal(t.interState, false);
});

test('mixed rates with a discount and delivery add up to the order total', () => {
  const products = [{ id: 'a', gstRate: 5 }, { id: 'b', gstRate: 18 }, { id: 'c', gstRate: 0 }];
  for (const total of [999.99, 1234.57, 3333.33, 0]) {
    const t = invoiceTax({ items: [{ id: 'a', price: 333.33, qty: 3 }, { id: 'b', price: 199, qty: 1 }, { id: 'c', price: 7, qty: 2 }], total, shippingAddress: chennai }, products, settings);
    const sum = t.rates.reduce((s, r) => s + Math.round(r.taxable * 100) + Math.round(r.tax * 100), 0);
    assert.equal(sum, Math.round(total * 100));
    t.rates.forEach(r => assert.equal(Math.round(r.tax * 100) % 2, 0, 'CGST equals SGST'));
  }
});

test('the rate saved with an order wins over the current one', () => {
  const products = { a: { id: 'a', title: 'A', price: 105, gstRate: 5, hsnCode: '8713', status: 'Active' } };
  const { items, total } = priceOrder({ items: [{ id: 'a', qty: 1 }], products, discounts: [], settings: { ...settings, shippingFee: 0 } });
  const [line] = invoiceTax({ items, total }, [{ id: 'a', gstRate: 18, hsnCode: '9999' }], settings).lines;
  assert.deepEqual([line.gstRate, line.hsnCode, line.tax], [5, '8713', 5.0]);
});

test('IGST for buyers outside the state', () => {
  assert.equal(isInterState({ shippingAddress: { pincode: '560001' } }, settings), true);
  assert.equal(isInterState({ shippingAddress: { pincode: '641001' } }, settings), false);
  assert.equal(isInterState({ gstDetails: { gstNumber: '29ABCDE1234F1Z5' }, shippingAddress: chennai }, settings), true);
});

test('customer text is escaped on printed pages, and costs are stripped', () => {
  assert.equal(escapeHtml('<img src=x onerror="a()">'), '&lt;img src=x onerror=&quot;a()&quot;&gt;');
  assert.deepEqual(withoutCost({ id: 'a', costPrice: 5, price: 9 }), { id: 'a', price: 9 });
});
