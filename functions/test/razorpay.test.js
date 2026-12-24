import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyPaymentSignature, verifyWebhookSignature } from '../src/razorpay.js';

const sign = (secret, payload) => createHmac('sha256', secret).update(payload).digest('hex');

test('accepts a correct checkout signature', () => {
  const signature = sign('key_secret', 'order_ABC|pay_XYZ');
  assert.equal(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', signature, keySecret: 'key_secret' }), true);
});

test('rejects a tampered or mismatched checkout signature', () => {
  const signature = sign('key_secret', 'order_ABC|pay_XYZ');
  assert.equal(verifyPaymentSignature({ razorpayOrderId: 'order_OTHER', razorpayPaymentId: 'pay_XYZ', signature, keySecret: 'key_secret' }), false);
  assert.equal(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', signature, keySecret: 'wrong' }), false);
  assert.equal(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', signature: 'short', keySecret: 'key_secret' }), false);
  assert.equal(verifyPaymentSignature({ razorpayOrderId: 'order_ABC', razorpayPaymentId: 'pay_XYZ', signature: '', keySecret: 'key_secret' }), false);
});

test('verifies webhook signatures over the raw body', () => {
  const rawBody = Buffer.from('{"event":"order.paid"}');
  const signature = sign('hook_secret', rawBody);
  assert.equal(verifyWebhookSignature({ rawBody, signature, webhookSecret: 'hook_secret' }), true);
  assert.equal(verifyWebhookSignature({ rawBody: Buffer.from('{"event":"order.paid" }'), signature, webhookSecret: 'hook_secret' }), false);
  assert.equal(verifyWebhookSignature({ rawBody, signature: undefined, webhookSecret: 'hook_secret' }), false);
});
