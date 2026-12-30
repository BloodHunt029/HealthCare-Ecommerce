// How orders are described to customers. The stages match functions/src/tracking.js
// (functions/test/orderStatus.test.js checks that).

export const ORDER_STEPS = ['placed', 'confirmed', 'shipped', 'delivered'];
export const STAGE_LABELS = { placed: 'Placed', confirmed: 'Confirmed', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' };

/** The customer collects this order from the shop. */
export const isPickup = (order) => order?.deliveryMethod === 'pickup';
export const stageLabel = (order, stage) => (isPickup(order) && { shipped: 'Ready to collect', delivered: 'Collected' }[stage]) || STAGE_LABELS[stage];

export function orderStage(order) {
  if (order.stage) return order.stage; // already worked out by the server
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'awaiting_payment') return 'placed';
  if (order.status === 'delivered' || order.status === 'fulfilled') return 'delivered';
  if (order.status === 'shipped') return 'shipped';
  return 'confirmed';
}

export function paymentLabel(order) {
  if (order.paymentStatus === 'pending') {
    if (orderStage(order) === 'cancelled') return 'Not paid';
    if (order.paymentMethod !== 'cod') return 'Payment to be confirmed';
    return isPickup(order) ? 'Pay at pickup' : 'Pay on delivery';
  }
  return {
    paid: 'Paid', awaiting_payment: 'Not paid yet', failed: 'Payment failed', expired: 'Payment not completed',
    refunded: 'Refunded', partially_refunded: 'Partly refunded'
  }[order.paymentStatus] || '';
}

export function orderDate(order) {
  const date = new Date(order.createdAt || order.date || '');
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const sameOrderId = (a, b) => {
  const clean = (v) => String(v || '').trim().replace(/^#/, '').toUpperCase();
  return clean(a) !== '' && clean(a) === clean(b);
};
