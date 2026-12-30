import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestSellers, canBecome, customerMatches, inTab, orderMatches, ORDER_TABS, percentChange, previousRange, PRODUCT_TABS, productMatches, stockNumber, STOCK_TABS, tabCounts } from '../../src/adminLists.js';
import { adminPath, adminScreen } from '../../src/adminRoutes.js';
import { SCREEN_ROLES } from '../../src/adminAccess.js';

test('order tabs: what is waiting, unpaid and done', () => {
  const orders = [{ status: 'pending', paymentStatus: 'pending' }, { status: 'shipped', paymentStatus: 'paid' }, { status: 'delivered', paymentStatus: 'paid' },
    { status: 'fulfilled', paymentStatus: 'pending' }, { status: 'cancelled', paymentStatus: 'pending' }, { status: 'awaiting_payment', paymentStatus: 'awaiting_payment' }];
  assert.deepEqual(tabCounts(ORDER_TABS, orders).map(t => [t.id, t.count]), [['all', 6], ['tosend', 1], ['unpaid', 2], ['shipped', 1], ['delivered', 2], ['unfinished', 1], ['cancelled', 1]]);
  assert.deepEqual(tabCounts(ORDER_TABS, []).map(t => t.id), ['all']);
});

test('several orders at once: finished, cancelled and unpaid online orders are left alone', () => {
  assert.equal(canBecome({ status: 'pending' }, 'shipped'), true);
  assert.equal(canBecome({ status: 'shipped' }, 'fulfilled'), true);
  for (const status of ['shipped', 'fulfilled', 'delivered', 'cancelled', 'awaiting_payment']) assert.equal(canBecome({ status }, 'shipped'), false, status);
});

test('product tabs: sold out, low, hidden and without a photo', () => {
  const is = (id, p) => inTab(PRODUCT_TABS, id)({ status: 'Active', image: 'x', stock: 10, ...p });
  assert.equal(is('soldout', { stock: 0 }), true);
  assert.equal(is('soldout', { stock: 0, inventoryPolicy: 'continue' }), false); // still sells
  assert.equal(is('low', { stock: 3 }), true);
  assert.equal(is('low', { stock: 0 }), false);
  assert.equal(is('low', { stock: 8, lowStockThreshold: 10 }), true);
  assert.equal(is('soldout', { stock: 0, status: 'Draft' }), false);
  assert.equal(is('hidden', { status: 'Draft' }), true);
  assert.equal(is('nophoto', { image: '', images: [] }), true);
  assert.equal(inTab(STOCK_TABS, 'sizes')({ options: [{ name: 'S', price: 1 }, { name: 'M', price: 1 }] }), true);
});

test('search finds words in any order, and phone numbers however they are typed', () => {
  assert.equal(productMatches({ title: 'Foldable Wheelchair', brand: 'Vissco', sku: 'AC1' }, 'vissco wheel'), true);
  assert.equal(productMatches({ title: 'Foldable Wheelchair' }, 'bed'), false);
  assert.equal(customerMatches({ name: 'Asha', phone: '+919444444444' }, '94444 44444'), true);
  assert.equal(orderMatches({ id: 'AC-1', customerName: 'Asha', items: [{ title: 'Walker' }] }, 'walker'), true);
  assert.equal(orderMatches({ id: 'AC-1', customerName: 'Asha', customerPhone: '+919444444444' }, 'ac-2'), false);
});

test('figures are compared with the same number of days before', () => {
  assert.deepEqual(previousRange({ start: '2026-12-24', end: '2026-12-30' }), { start: '2026-12-17', end: '2026-12-23' });
  assert.equal(previousRange({ start: '', end: '2026-12-30' }), null);
  assert.equal(percentChange(150, 100), 50);
  assert.equal(percentChange(50, 0), null);
});

test('best sellers count real sales only', () => {
  const order = (o) => ({ date: '2026-12-30', status: 'pending', paymentStatus: 'paid', ...o });
  const best = bestSellers([order({ items: [{ id: 'a', title: 'A', qty: 2, price: 10 }] }), order({ items: [{ id: 'a', title: 'A', qty: 1, price: 10 }, { id: 'b', title: 'B', qty: 1, price: 99 }] }),
    order({ status: 'cancelled', items: [{ id: 'b', title: 'B', qty: 9, price: 99 }] }), order({ paymentStatus: 'refunded', items: [{ id: 'b', title: 'B', qty: 9, price: 99 }] })], { start: '2026-12-30', end: '2026-12-30' });
  assert.deepEqual(best.map(b => [b.id, b.qty, b.sales]), [['a', 3, 30], ['b', 1, 99]]);
});

test('typed stock must be a whole number', () => {
  assert.equal(stockNumber(' 12 '), 12);
  for (const bad of ['', '-1', '1.5', 'two', '1e3']) assert.equal(stockNumber(bad), null, bad);
});

test('every admin screen has its own address', () => {
  for (const screen of Object.keys(SCREEN_ROLES)) assert.equal(adminScreen(adminPath(screen)), screen);
  assert.equal(adminScreen('/admin/nonsense'), 'dashboard');
});
