// Razorpay helpers: signature checks and REST calls (Node's built-in fetch and crypto, no SDK).
import { createHmac, timingSafeEqual } from 'node:crypto';

const API_BASE = 'https://api.razorpay.com/v1';

const safeEqualHex = (a, b) => {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
};

const hmacHex = (secret, payload) => createHmac('sha256', secret).update(payload).digest('hex');

// Checkout callback: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret)
export function verifyPaymentSignature({ razorpayOrderId, razorpayPaymentId, signature, keySecret }) {
  if (!razorpayOrderId || !razorpayPaymentId || !signature || !keySecret) return false;
  return safeEqualHex(hmacHex(keySecret, `${razorpayOrderId}|${razorpayPaymentId}`), signature);
}

// Webhook: X-Razorpay-Signature = HMAC_SHA256(raw request body, webhook_secret)
export function verifyWebhookSignature({ rawBody, signature, webhookSecret }) {
  if (!rawBody || !signature || !webhookSecret) return false;
  return safeEqualHex(hmacHex(webhookSecret, rawBody), signature);
}

async function razorpayRequest(path, { keyId, keySecret, method = 'GET', body }) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`,
      'Content-Type': 'application/json'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const description = data?.error?.description || `HTTP ${res.status}`;
    const err = new Error(`Razorpay ${method} ${path} failed: ${description}`);
    err.status = res.status;
    err.razorpay = data?.error || null;
    throw err;
  }
  return data;
}

export function createOrder({ keyId, keySecret, amountPaise, receipt, notes }) {
  return razorpayRequest('/orders', {
    keyId, keySecret, method: 'POST',
    body: { amount: amountPaise, currency: 'INR', receipt, notes }
  });
}

export function fetchPayment({ keyId, keySecret, paymentId }) {
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`, { keyId, keySecret });
}

export function refundPayment({ keyId, keySecret, paymentId, amountPaise, notes }) {
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    keyId, keySecret, method: 'POST',
    body: { amount: amountPaise, speed: 'normal', notes }
  });
}

export async function fetchOrderPayments({ keyId, keySecret, razorpayOrderId }) {
  const data = await razorpayRequest(`/orders/${encodeURIComponent(razorpayOrderId)}/payments`, { keyId, keySecret });
  return Array.isArray(data?.items) ? data.items : [];
}
