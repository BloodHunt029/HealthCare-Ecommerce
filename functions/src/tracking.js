// Public order tracking: anyone with the order number AND the phone number used at checkout
// can see a reduced view of the order. Nothing internal (timeline notes, payment ids, full
// address, email, GST details) is returned.

const digits = (v) => String(v || '').replace(/\D/g, '');

/** True when the last 10 digits of both numbers match (handles +91 / 0 prefixes). */
export function phonesMatch(stored, given) {
  const a = digits(stored).slice(-10);
  const b = digits(given).slice(-10);
  return a.length === 10 && a === b;
}

export function normalizeOrderId(raw) {
  const id = String(raw || '').trim().replace(/^#/, '').toUpperCase();
  return /^[A-Z0-9-]{3,40}$/.test(id) ? id : null;
}

const STEPS = ['placed', 'confirmed', 'shipped', 'delivered'];

/** Where the order is on the placed → confirmed → shipped → delivered path. */
export function trackingStage(order) {
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'awaiting_payment') return 'placed';
  if (order.status === 'delivered' || order.status === 'fulfilled') return 'delivered';
  if (order.status === 'shipped') return 'shipped';
  return 'confirmed';
}

const maskName = (name) => String(name || '')
  .split(/\s+/).filter(Boolean)
  .map((w, i) => (i === 0 ? w : `${w[0]}.`))
  .join(' ');

export function trackingView(order) {
  const stage = trackingStage(order);
  return {
    id: order.id,
    date: order.date || null,
    createdAt: order.createdAt || null,
    customerName: maskName(order.customerName),
    stage,
    steps: STEPS,
    status: order.status,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.paymentMethod,
    total: Number(order.total) || 0,
    items: (order.items || []).map(i => ({ title: String(i.title || ''), qty: Number(i.qty) || 0, variant: i.variant || null })),
    deliveryMethod: order.deliveryMethod || 'delivery',
    pickupAddress: order.deliveryMethod === 'pickup' ? order.shippingAddress?.address || null : null, // the shop's address, not the customer's
    deliveryCity: order.shippingAddress?.city || null,
    deliveryPincode: order.shippingAddress?.pincode || null,
    invoiceNumber: order.invoiceNumber || null,
    cancelReason: stage === 'cancelled' ? (order.cancelReason ? 'Payment not completed' : 'Cancelled') : null
  };
}

/**
 * Look up an order for the tracking page. Returns null for "not found" and for a wrong phone
 * number alike, so the endpoint can't be used to discover which order numbers exist.
 */
export async function lookupOrderForTracking(db, { orderId, phone }) {
  const id = normalizeOrderId(orderId);
  if (!id || digits(phone).length < 10) return null;
  const snap = await db.collection('healthcare_orders').doc(id).get();
  if (!snap.exists) return null;
  const order = { id: snap.id, ...snap.data() };
  if (!phonesMatch(order.customerPhone, phone)) return null;
  return trackingView(order);
}
