// Customer WhatsApp messages for orders. Staff send these by hand: the admin opens a wa.me link
// with the text filled in, and staff press Send in their own WhatsApp.

import { isPickup } from './orders.js';

export const MESSAGE_TYPES = {
  confirmed: 'Order confirmed',
  payment_reminder: 'Payment reminder',
  shipped: 'Shipped',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refund issued'
};

/** The messages that make sense for this order, by type. */
export function messageTypes(order) {
  if (!isPickup(order)) return MESSAGE_TYPES;
  const { out_for_delivery: _notForPickup, ...types } = MESSAGE_TYPES;
  return { ...types, shipped: 'Ready to collect', delivered: 'Collected' };
}

// Join message lines: skip missing optional lines (null / false / undefined), and never leave
// two blank lines in a row or a blank line at the start or end
function joinLines(lines) {
  const out = [];
  for (const line of lines) {
    if (line === null || line === undefined || line === false) continue;
    if (line === '' && (out.length === 0 || out[out.length - 1] === '')) continue;
    out.push(line);
  }
  while (out.length && out[out.length - 1] === '') out.pop();
  return out.join('\n');
}

const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN')}`;
const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

/** wa.me wants the full international number with no "+": always 91 + the last 10 digits. */
export function whatsappNumber(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  return `91${digits.slice(-10)}`;
}

export function whatsappLink(phone, text) {
  const number = whatsappNumber(phone);
  return number ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null;
}

/** The address customers should use. The build checks which one really opens this site and writes it into the page. */
export function siteOrigin(storeSettings) {
  const built = typeof document !== 'undefined' && document.documentElement.dataset.site;
  if (built) return built;
  const domain = String(storeSettings?.domain || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (domain) return `https://${domain}`;
  return typeof window !== 'undefined' ? window.location.origin : '';
}

/** The message that fits the order's current state, used as the default choice. */
export function suggestedMessageType(order) {
  if (!order) return 'confirmed';
  if (order.paymentStatus === 'refunded' || order.paymentStatus === 'partially_refunded') return 'refunded';
  if (order.status === 'cancelled') return 'cancelled';
  if (order.status === 'delivered' || order.status === 'fulfilled') return 'delivered';
  if (order.status === 'shipped') return 'shipped';
  if (order.paymentMethod === 'upi' && order.paymentStatus === 'pending') return 'payment_reminder';
  return 'confirmed';
}

function paymentLine(order, storeSettings) {
  const total = money(order.total);
  if (order.paymentStatus === 'paid') return `Payment of ${total} received. Thank you!`;
  if (order.paymentMethod === 'cod') return isPickup(order) ? `Please pay ${total} when you collect it (cash or UPI).` : `Please keep ${total} ready to pay on delivery (cash or UPI).`;
  if (order.paymentMethod === 'upi') {
    const next = isPickup(order) ? "We'll get it ready" : "We'll dispatch";
    return storeSettings?.upiId
      ? `Please pay ${total} by UPI to ${storeSettings.upiId} with order number ${order.id} in the note. ${next} once it's received.`
      : `Please complete the UPI payment of ${total}. ${next} once it's received.`;
  }
  return `Order total: ${total}.`;
}

/**
 * Build the text for one message.
 * @param order the order document
 * @param type one of MESSAGE_TYPES
 * @param storeSettings Store Settings (name, phone, domain, UPI id)
 */
export function buildOrderMessage(order, type, storeSettings = {}) {
  const brand = storeSettings.storeName || 'our store';
  const helpline = storeSettings.storePhone ? `Questions? Call ${storeSettings.storePhone}.` : 'Questions? Just reply to this message.';
  const trackUrl = `${siteOrigin(storeSettings)}/track/${encodeURIComponent(order.id)}`;
  const hi = `Hi ${firstName(order.customerName)},`;
  const pickup = isPickup(order);
  const items = (order.items || []).map(i => `• ${i.title}${i.variant ? ` (${i.variant})` : ''} × ${i.qty}`).join('\n');

  switch (type) {
    case 'confirmed':
      return joinLines([
        `${hi} thank you for your order with ${brand}!`,
        '',
        `Order: ${order.id}`,
        items,
        '',
        paymentLine(order, storeSettings),
        pickup ? `Collect from: ${order.shippingAddress?.address}. We'll message you when it's ready.` : null,
        '',
        `Track your order: ${trackUrl}`,
        helpline
      ]);

    case 'payment_reminder':
      return joinLines([
        `${hi} this is a reminder about your ${brand} order ${order.id}.`,
        '',
        paymentLine(order, storeSettings),
        '',
        helpline
      ]);

    case 'shipped': {
      if (pickup) {
        return joinLines([
          `${hi} your ${brand} order ${order.id} is ready to collect.`,
          '',
          `Collect from: ${order.shippingAddress?.address}`,
          order.paymentStatus !== 'paid' ? paymentLine(order, storeSettings) : null,
          'Please bring this order number with you.',
          '',
          helpline
        ]);
      }
      const courierLine = order.courierName && order.trackingNumber
        ? `Courier: ${order.courierName}\nTracking number: ${order.trackingNumber}`
        : order.courierName
          ? `Courier: ${order.courierName}`
          : order.trackingNumber
            ? `Tracking number: ${order.trackingNumber}`
            : null;
      return joinLines([
        `${hi} good news! Your ${brand} order ${order.id} has been shipped.`,
        '',
        courierLine,
        order.trackingUrl ? `Courier tracking: ${order.trackingUrl}` : null,
        order.paymentStatus !== 'paid' && order.paymentMethod === 'cod' ? `Please keep ${money(order.total)} ready to pay on delivery.` : null,
        '',
        `Order status: ${trackUrl}`,
        helpline
      ]);
    }

    case 'out_for_delivery':
      return joinLines([
        `${hi} your ${brand} order ${order.id} is out for delivery today.`,
        order.paymentStatus !== 'paid' && order.paymentMethod === 'cod' ? `Please keep ${money(order.total)} ready (cash or UPI).` : null,
        '',
        helpline
      ]);

    case 'delivered':
      return joinLines([
        `${hi} your ${brand} order ${order.id} has been ${pickup ? 'collected. Thank you' : 'delivered'}.`,
        '',
        'We hope everything is working well. If you need help setting up or using the equipment, just reply here.',
        helpline
      ]);

    case 'cancelled':
      return joinLines([
        `${hi} your ${brand} order ${order.id} has been cancelled.`,
        order.paymentStatus === 'paid' ? 'Any amount you paid will be refunded to your original payment method.' : null,
        '',
        `If this is unexpected, or you'd like to order again, just reply here. ${helpline}`
      ]);

    case 'refunded': {
      const refunded = Number(order.refundedAmount ?? (order.refundedPaise ? order.refundedPaise / 100 : 0)) || null;
      return joinLines([
        `${hi} we've issued a refund${refunded ? ` of ${money(refunded)}` : ''} for your ${brand} order ${order.id}.`,
        order.paymentMethod === 'razorpay'
          ? 'It goes back to your original payment method and usually shows in 5–7 working days, depending on your bank.'
          : 'We will confirm the transfer details with you.',
        '',
        helpline
      ]);
    }

    default:
      return `${hi} an update on your ${brand} order ${order.id}. ${helpline}`;
  }
}
