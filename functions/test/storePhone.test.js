import test from 'node:test';
import assert from 'node:assert/strict';
import { STORE_PHONE, withStoreName } from '../../src/storeName.js';

test('the placeholder phone number is replaced in saved settings and layout', () => {
  assert.equal(withStoreName({ storePhone: '+91 98401 23456' }).storePhone, STORE_PHONE);
  assert.equal(withStoreName({ whatsappPhone: '+919840123456' }).whatsappPhone, STORE_PHONE);
  assert.equal(withStoreName({ footerContactPhone: '98401 23456' }).footerContactPhone, STORE_PHONE);
});

test('any other saved number, and other settings, are kept', () => {
  const saved = { storePhone: '+91 90000 00000', whatsappPhone: '', razorpayKeyId: 'rzp_test_98401234567890' };
  assert.deepEqual(withStoreName(saved), saved);
});
