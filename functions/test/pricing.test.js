import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  priceOrder, validateCheckoutDetails, financialYear, formatInvoiceNumber, PricingError
} from '../src/pricing.js';

const products = new Map([
  ['bed', { id: 'bed', title: 'Hospital Bed', price: 48500, stock: 3 }],
  ['bp', { id: 'bp', title: 'BP Monitor', price: 2150, stock: 0 }],
  ['cane', { id: 'cane', title: 'Quad Cane', price: 1350 }], // untracked stock
  ['odd', { id: 'odd', title: 'Odd Price', price: 99.99, stock: 10 }],
  ['draft', { id: 'draft', title: 'Draft', price: 100, status: 'draft' }],
  ['draft2', { id: 'draft2', title: 'Draft from admin', price: 100, status: 'Draft' }],
  ['archived', { id: 'archived', title: 'Archived', price: 100, status: 'Archived' }]
]);
const discounts = [
  { code: 'WELCOME10', discountType: 'percentage', value: 10, minOrder: 1000, active: true },
  { code: 'FLAT500', discountType: 'fixed', value: 500, minOrder: 5000, active: true },
  { code: 'SHIPFREE', type: 'freeship', value: 0, minOrder: 0, isActive: true },
  { code: 'OLD', discountType: 'fixed', value: 100, minOrder: 0, active: false },
  { code: 'USEDUP', discountType: 'fixed', value: 100, minOrder: 0, active: true, limit: 5, usageCount: 5 }
];
const settings = { freeShippingThreshold: 2000 };

const price = (items, couponCode) => priceOrder({ items, products, discounts, settings, couponCode });
const rejects = (fn, code, re) => assert.throws(fn, (e) => e instanceof PricingError && e.code === code && (!re || re.test(e.message)));

test('uses server prices, ignoring any price the browser sends', () => {
  const r = price([{ id: 'bed', qty: 1, price: 1 }]);
  assert.equal(r.subtotal, 48500);
  assert.equal(r.items[0].price, 48500);
  assert.equal(r.total, 48500);
  assert.equal(r.totalPaise, 4850000);
});

test('adds shipping below the free threshold and none at or above it', () => {
  assert.equal(price([{ id: 'cane', qty: 1 }]).shippingFee, 150);
  assert.equal(price([{ id: 'cane', qty: 1 }]).total, 1500);
  assert.equal(price([{ id: 'cane', qty: 2 }]).shippingFee, 0);
});

test('percentage, fixed and free-shipping coupons', () => {
  assert.equal(price([{ id: 'cane', qty: 1 }], 'welcome10').discountAmount, 135);
  assert.equal(price([{ id: 'bed', qty: 1 }], 'FLAT500').total, 48000);
  const ship = price([{ id: 'cane', qty: 1 }], 'SHIPFREE');
  assert.equal(ship.shippingFee, 0);
  assert.equal(ship.total, 1350);
  assert.equal(ship.couponCode, 'SHIPFREE');
});

test('rejects invalid, inactive, under-minimum and used-up coupons', () => {
  rejects(() => price([{ id: 'cane', qty: 1 }], 'NOPE'), 'failed-precondition', /not valid/);
  rejects(() => price([{ id: 'cane', qty: 1 }], 'OLD'), 'failed-precondition', /not valid/);
  rejects(() => price([{ id: 'cane', qty: 1 }], 'FLAT500'), 'failed-precondition', /minimum/);
  rejects(() => price([{ id: 'cane', qty: 1 }], 'USEDUP'), 'failed-precondition', /usage limit/);
});

test('checks stock across lines of the same product', () => {
  rejects(() => price([{ id: 'bed', qty: 2 }, { id: 'bed', qty: 2, variant: 'Blue' }]), 'failed-precondition', /Only 3/);
  rejects(() => price([{ id: 'bp', qty: 1 }]), 'failed-precondition', /out of stock/);
  assert.equal(price([{ id: 'cane', qty: 99 }]).items[0].qty, 99);
});

test('rejects unknown, draft, rental and malformed items', () => {
  rejects(() => price([{ id: 'ghost', qty: 1 }]), 'not-found');
  for (const id of ['draft', 'draft2', 'archived']) rejects(() => price([{ id, qty: 1 }]), 'failed-precondition');
  rejects(() => price([{ id: 'bed', qty: 1, type: 'rent' }]), 'invalid-argument', /Rentals/);
  rejects(() => price([{ id: 'bed', qty: 0 }]), 'invalid-argument');
  rejects(() => price([{ id: 'bed', qty: 1.5 }]), 'invalid-argument');
  rejects(() => price([{ id: 'bed', qty: 100 }]), 'invalid-argument');
  rejects(() => price([]), 'invalid-argument', /empty/);
  rejects(() => price(Array.from({ length: 51 }, () => ({ id: 'cane', qty: 1 }))), 'invalid-argument');
});

test('handles paise rounding correctly', () => {
  const r = price([{ id: 'odd', qty: 3 }]);
  assert.equal(r.subtotal, 299.97);
  assert.equal(r.totalPaise, 29997 + 15000);
  assert.equal(r.total, 449.97);
});

const goodDetails = {
  customer: { name: ' Asha ', phone: '98402 23344', email: 'Asha@Example.com' },
  shippingAddress: { address: '14 Main Rd', city: 'Chennai', pincode: '600041' }
};

test('validates and normalises checkout details', () => {
  const d = validateCheckoutDetails(goodDetails);
  assert.equal(d.customer.name, 'Asha');
  assert.equal(d.customer.phone, '+919840223344');
  assert.equal(d.customer.email, 'asha@example.com');
  assert.equal(d.gstDetails, null);
  assert.equal(validateCheckoutDetails({ ...goodDetails, customer: { ...goodDetails.customer, email: '' } }).customer.email, null);
});

test('rejects bad phone, pincode, email and GSTIN', () => {
  const bad = (patch) => () => validateCheckoutDetails({ ...goodDetails, ...patch });
  rejects(bad({ customer: { name: 'A', phone: '12345' } }), 'invalid-argument', /mobile/);
  rejects(bad({ shippingAddress: { address: 'x', city: 'y', pincode: '060004' } }), 'invalid-argument', /pincode/);
  rejects(bad({ customer: { name: 'A', phone: '9840223344', email: 'nope' } }), 'invalid-argument', /email/);
  rejects(bad({ gstDetails: { companyName: 'Clinic', gstNumber: '123' } }), 'invalid-argument', /GSTIN/);
  assert.equal(validateCheckoutDetails({ ...goodDetails, gstDetails: { companyName: 'Clinic', gstNumber: '33aaaaa0000a1z5' } }).gstDetails.gstNumber, '33AAAAA0000A1Z5');
});

test('financial year and invoice numbers', () => {
  assert.equal(financialYear(new Date(2026, 11, 24)), '2026-27');
  assert.equal(financialYear(new Date(2027, 2, 31)), '2026-27');
  assert.equal(financialYear(new Date(2027, 3, 1)), '2027-28');
  assert.equal(formatInvoiceNumber('2026-27', 42), 'INV/2026-27/00042');
});
