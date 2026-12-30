// The customer list in the admin (healthcare_store/aeon_customers).
// functions/src/orders.js matches customers the same way for online orders.

const phoneKey = (v) => String(v || '').replace(/\D/g, '').slice(-10);
const emailKey = (v) => String(v || '').trim().toLowerCase();

/** 'VIP, clinic' or ['VIP', 'clinic'] as a list. */
export const tagList = (tags) => (Array.isArray(tags) ? tags : String(tags || '').split(','))
  .map(t => String(t).trim()).filter(Boolean);

/** A customer with every field the screens need, whatever was stored. */
export const cleanCustomer = (c) => ({
  ...c,
  id: String(c?.id || `c_${phoneKey(c?.phone) || emailKey(c?.email)}`),
  name: String(c?.name || ''),
  phone: String(c?.phone || ''),
  email: String(c?.email || ''),
  location: String(c?.location || ''),
  ordersCount: Number(c?.ordersCount) || 0,
  totalSpent: Number(c?.totalSpent) || 0,
  tags: tagList(c?.tags)
});

/** Position of the customer with this phone number or email address, or -1. A blank one never matches. */
export const customerIndex = (customers, { phone, email }) => {
  const p = phoneKey(phone);
  const e = emailKey(email);
  return customers.findIndex(c => (p.length === 10 && phoneKey(c?.phone) === p) || (e && emailKey(c?.email) === e));
};

/** The list with this customer added, or their details updated if they are already in it. */
export function withCustomer(customers, details) {
  const index = customerIndex(customers, details);
  if (index < 0) return [...customers, cleanCustomer({ ...details, id: details.id || `c_${Date.now()}` })];
  const old = cleanCustomer(customers[index]);
  const filled = Object.fromEntries(['name', 'phone', 'email', 'location', 'notes'].filter(f => details[f]).map(f => [f, details[f]]));
  return customers.map((c, i) => (i === index ? { ...old, ...filled, tags: [...new Set([...old.tags, ...tagList(details.tags)])] } : c));
}

/** The list after this customer placed an order. */
export function withOrder(customers, order) {
  const index = customerIndex(customers, { phone: order.customerPhone, email: order.customerEmail });
  const list = index >= 0 ? customers : withCustomer(customers, {
    name: order.customerName, phone: order.customerPhone, email: order.customerEmail,
    location: order.shippingAddress?.city, tags: ['Phone order']
  });
  const at = index >= 0 ? index : list.length - 1;
  return list.map((c, i) => (i === at
    ? { ...cleanCustomer(c), ordersCount: (Number(c.ordersCount) || 0) + 1, totalSpent: (Number(c.totalSpent) || 0) + (Number(order.total) || 0) } : c));
}
