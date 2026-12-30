import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { istDate, istStamp, addDays } from '../../src/time.js';
import { cleanCustomer, customerIndex, withCustomer, withOrder } from '../../src/customers.js';
import { dateRange, ordersBetween, saleAmount, salesChart } from '../../src/sales.js';
import { SCREEN_ROLES, canOpen } from '../../src/adminAccess.js';
import { newProductFromCsv, parseCsv, productsFromCsv } from '../../src/productCsv.js';

test('dates and times are Indian, also just after midnight', () => {
  const night = new Date('2026-12-29T20:00:00Z'); // 1:30 am on the 30th in India
  assert.equal(istDate(night), '2026-12-30');
  assert.equal(istStamp(night), '2026-12-30 01:30');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
});

test('customers match by phone or email, and blanks never match', () => {
  const list = [{ id: 'a', name: 'A', phone: '+91 98402 23344', email: '' }, { id: 'b', name: 'B', phone: '', email: 'b@x.in' }];
  assert.equal(customerIndex(list, { phone: '9840223344' }), 0);
  assert.equal(customerIndex(list, { phone: '', email: 'B@x.in' }), 1);
  assert.equal(customerIndex(list, { phone: '9000000000', email: '' }), -1);
  assert.equal(customerIndex(list, { phone: '', email: '' }), -1);
});

test('customers stored with missing or text fields are made safe', () => {
  const c = cleanCustomer({ id: 'x', name: 'X', tags: 'VIP, clinic,' });
  assert.deepEqual([c.tags, c.phone, c.email, c.totalSpent, c.ordersCount], [['VIP', 'clinic'], '', '', 0, 0]);
});

test('saving a known customer updates them, and orders add to the right one', () => {
  let list = withCustomer([], { name: 'A', phone: '+919840223344', email: '', tags: 'VIP' });
  list = withCustomer(list, { name: 'A Kumar', phone: '9840223344', email: 'a@x.in', tags: 'clinic' });
  assert.equal(list.length, 1);
  assert.equal(list[0].name, 'A Kumar');
  assert.deepEqual(list[0].tags, ['VIP', 'clinic']);
  list = withOrder(list, { customerName: 'A', customerPhone: '9840223344', customerEmail: '', total: 500 });
  list = withOrder(list, { customerName: 'C', customerPhone: '9000000001', customerEmail: '', total: 200 });
  assert.deepEqual(list.map(c => [c.name, c.ordersCount, c.totalSpent]), [['A Kumar', 1, 500], ['C', 1, 200]]);
});

test('sales leave out unpaid and cancelled orders and take off refunds', () => {
  const orders = [
    { status: 'pending', total: 1000, date: '2026-12-30' },
    { status: 'fulfilled', total: 1000, refundedPaise: 25000, paymentStatus: 'partially_refunded', date: '2026-12-29' },
    { status: 'pending', total: 700, paymentStatus: 'refunded', date: '2026-12-29' },
    { status: 'cancelled', total: 5000, date: '2026-12-30' },
    { status: 'awaiting_payment', total: 5000, date: '2026-12-30' },
    { status: 'pending', total: 900, date: '2026-11-01' }
  ];
  const range = dateRange('7days', '2026-12-30');
  const sold = ordersBetween(orders, range);
  assert.equal(sold.reduce((s, o) => s + saleAmount(o), 0), 1750);
  const chart = salesChart(sold, range);
  assert.equal(chart.length, 7);
  assert.deepEqual(chart.slice(-2).map(b => b.sales), [750, 1000]);
});

test('every date choice adds up to the same sales in the chart', () => {
  const orders = Array.from({ length: 60 }, (_, i) => ({ status: 'pending', total: 10, date: addDays('2026-12-30', -i) }));
  for (const preset of ['today', 'yesterday', '7days', '30days', 'this_month', 'last_month', 'all_time']) {
    const range = dateRange(preset, '2026-12-30');
    const sold = ordersBetween(orders, range);
    assert.equal(salesChart(sold, range).reduce((s, b) => s + b.sales, 0), sold.length * 10, preset);
  }
  assert.deepEqual(dateRange('last_month', '2026-03-15'), { start: '2026-02-01', end: '2026-02-28' });
  assert.deepEqual(dateRange('last_month', '2026-01-15'), { start: '2025-12-01', end: '2025-12-31' });
});

test('menu roles match the database rules for customer details', () => {
  const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8');
  const [, body] = rules.match(/function seesCustomers\(\) \{\s*return hasRole\(\[(.*?)\]\)/);
  const allowed = body.split(',').map(s => s.trim().replace(/'/g, '')).sort();
  for (const screen of ['orders', 'leads', 'customers']) assert.deepEqual([...SCREEN_ROLES[screen]].sort(), allowed);
  assert.equal(canOpen('orders', 'Content Editor'), false);
  assert.equal(canOpen('settings', 'Order/Support Agent'), false);
});

test('CSV: quotes, commas and line breaks inside cells', () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n'), [['a', 'b'], ['x, "y"', '1\n2']]);
});

test('CSV: only what the file says, with every photo in order', () => {
  const { products, hasStock } = productsFromCsv([
    'Handle,Title,Vendor,Variant Price,Image Src,Image Position,Variant Compare At Price',
    'bed,Bed,,"48,500",https://x/2.jpg,2,', 'bed,,,,https://x/1.jpg,1,', 'cane,Cane,,,,,'
  ].join('\n'));
  assert.equal(hasStock, false);
  assert.deepEqual(products[0], { handle: 'bed', title: 'Bed', price: 48500, images: ['https://x/1.jpg', 'https://x/2.jpg'], image: 'https://x/1.jpg' });
  assert.deepEqual(products[1], { handle: 'cane', title: 'Cane' });
  assert.equal(newProductFromCsv(products[1]).status, 'Draft');
  assert.equal(newProductFromCsv(products[0]).status, 'Active');
  assert.match(productsFromCsv('Handle\nbed').problem, /Title/);
});
