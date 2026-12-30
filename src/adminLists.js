// The lists in the admin: their tabs, sorting, search and "compared with before" figures.
import { canBackorder, hasOptions } from './cart.js';
import { addDays } from './time.js';
import { ordersBetween } from './sales.js';

export const PAGE_SIZE = 50;

// ---------- Orders ----------
const isDelivered = (o) => o.status === 'fulfilled' || o.status === 'delivered';

export const ORDER_TABS = [
  ['all', 'All', () => true],
  ['tosend', 'To send', (o) => o.status === 'pending'],
  ['unpaid', 'To collect payment', (o) => o.paymentStatus === 'pending' && o.status !== 'cancelled'],
  ['shipped', 'Shipped', (o) => o.status === 'shipped'],
  ['delivered', 'Delivered', isDelivered],
  ['unfinished', 'Payment not finished', (o) => o.status === 'awaiting_payment'],
  ['cancelled', 'Cancelled', (o) => o.status === 'cancelled']
];

/** Orders that can still move to this status. Used for one order and for several at once. */
export const canBecome = (order, status) => !['fulfilled', 'delivered', 'cancelled', 'awaiting_payment'].includes(order.status)
  && order.status !== status;

// ---------- Products ----------
const isActive = (p) => (p.status || 'Active') === 'Active';
const LOW_STOCK = 3; // what the product form shows when no limit was entered
const stockOf = (p) => Number(p.stock) || 0;
const photosOf = (p) => (p.images?.length ? p.images : [p.image]).filter(Boolean);

export const isSoldOut = (p) => stockOf(p) <= 0 && !canBackorder(p);
export const isLowStock = (p) => stockOf(p) > 0 && stockOf(p) <= (Number(p.lowStockThreshold) || LOW_STOCK) && !canBackorder(p);
export const hasNoPhoto = (p) => !photosOf(p).length;

export const PRODUCT_TABS = [
  ['all', 'All', () => true],
  ['active', 'On the website', isActive],
  ['hidden', 'Hidden', (p) => !isActive(p)],
  ['low', 'Low in stock', (p) => isActive(p) && isLowStock(p)],
  ['soldout', 'Sold out', (p) => isActive(p) && isSoldOut(p)],
  ['nophoto', 'No photo', (p) => isActive(p) && hasNoPhoto(p)]
];

export const STOCK_TABS = [
  ['all', 'All', isActive],
  ['soldout', 'Sold out', (p) => isActive(p) && isSoldOut(p)],
  ['low', 'Low in stock', (p) => isActive(p) && isLowStock(p)],
  ['sizes', 'With sizes', (p) => isActive(p) && hasOptions(p)]
];

export const PRODUCT_SORTS = {
  none: ['Usual order', null],
  title: ['Name, A to Z', (a, b) => String(a.title).localeCompare(String(b.title))],
  priceUp: ['Price, low to high', (a, b) => Number(a.price) - Number(b.price)],
  priceDown: ['Price, high to low', (a, b) => Number(b.price) - Number(a.price)],
  stockUp: ['Stock, low to high', (a, b) => stockOf(a) - stockOf(b)],
  stockDown: ['Stock, high to low', (a, b) => stockOf(b) - stockOf(a)]
};

/** Every word typed must be in one of the texts. */
export const matches = (query, texts) => {
  const all = texts.filter(Boolean).join(' ').toLowerCase();
  return String(query).toLowerCase().split(/\s+/).filter(Boolean).every(word => all.includes(word));
};
export const productMatches = (p, query) => matches(query, [p.title, p.brand, p.sku, p.barcode]);
const digits = (v) => String(v || '').replace(/\D/g, '');
const personMatches = (query, texts, phone) => matches(query, [...texts, phone]) || (/^[\d\s+()-]{4,}$/.test(query.trim()) && digits(phone).includes(digits(query)));
export const orderMatches = (o, query) => personMatches(query, [o.id, o.customerName, o.customerEmail, ...(o.items || []).map(i => i.title)], o.customerPhone);
export const customerMatches = (c, query) => personMatches(query, [c.name, c.email, c.location, ...(c.tags || [])], c.phone);

/** [{ id, label, count }] for the tabs above a list; tabs without anything in them are left out, except the first. */
export const tabCounts = (tabs, list) => tabs.map(([id, label, test], i) => ({ id, label, count: list.filter(test).length, first: i === 0 }))
  .filter(t => t.first || t.count > 0);
export const inTab = (tabs, id) => tabs.find(t => t[0] === id)?.[2] || (() => true);

// ---------- Home ----------
/** The same number of days just before, or null for all time. */
export function previousRange({ start, end }) {
  if (!start || !end || start > end) return null;
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;
  return { start: addDays(start, -days), end: addDays(start, -1) };
}

/** Change in percent, or null when there was nothing before to compare with. */
export const percentChange = (now, before) => (before > 0 ? Math.round(((now - before) / before) * 100) : null);

/** What sold most in these dates: [{ id, title, qty, sales }] */
export function bestSellers(orders, range, count = 5) {
  const sold = new Map();
  for (const order of ordersBetween(orders, range)) {
    if (order.paymentStatus === 'refunded') continue;
    for (const item of order.items || []) {
      const key = item.id || item.title;
      const line = sold.get(key) || { id: item.id, title: item.title, qty: 0, sales: 0 };
      line.qty += Number(item.qty) || 0;
      line.sales += (Number(item.qty) || 0) * (Number(item.price) || 0);
      sold.set(key, line);
    }
  }
  return [...sold.values()].sort((a, b) => b.qty - a.qty || b.sales - a.sales).slice(0, count);
}

// ---------- Stock ----------
/** A typed stock number, or null when it isn't a whole number from 0 up. */
export const stockNumber = (text) => (/^\d{1,6}$/.test(String(text).trim()) ? Number(text) : null);
