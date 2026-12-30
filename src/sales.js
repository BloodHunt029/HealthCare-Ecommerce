// Sales figures on the admin home page, worked out from real orders only.
import { addDays, istDate } from './time.js';

/** Unpaid online checkouts and cancelled orders are not sales. */
export const isSale = (order) => order.status !== 'cancelled' && order.status !== 'awaiting_payment';

/** What an order brought in, after refunds. */
export const saleAmount = (order) => {
  const total = Number(order.total) || 0;
  if (order.paymentStatus === 'refunded') return 0;
  return Math.max(0, total - (Number(order.refundedPaise) || 0) / 100);
};

export const orderDay = (order) => (order.createdAt ? istDate(order.createdAt) : String(order.date || '').slice(0, 10));

/** First and last day of a choice in the date menu. All time has no first day. */
export function dateRange(preset, today, custom = {}) {
  const monthStart = `${today.slice(0, 8)}01`;
  if (preset === 'today') return { start: today, end: today };
  if (preset === 'yesterday') return { start: addDays(today, -1), end: addDays(today, -1) };
  if (preset === '7days') return { start: addDays(today, -6), end: today };
  if (preset === '30days') return { start: addDays(today, -29), end: today };
  if (preset === 'this_month') return { start: monthStart, end: today };
  if (preset === 'last_month') return { start: `${addDays(monthStart, -1).slice(0, 8)}01`, end: addDays(monthStart, -1) };
  if (preset === 'custom') return { start: custom.start, end: custom.end };
  return { start: '', end: today };
}

export const ordersBetween = (orders, { start, end }) => orders.filter(o => isSale(o) && orderDay(o) >= start && orderDay(o) <= end);

const label = (day, options) => new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { timeZone: 'UTC', ...options });

/** Bars for the chart: one per day up to two weeks, per week up to three months, otherwise per month. */
export function salesChart(orders, { start, end }) {
  const first = start || orders.map(orderDay).filter(Boolean).sort()[0] || end;
  const days = Math.round((Date.parse(end) - Date.parse(first)) / 86400000) + 1;
  const bars = [];
  if (!(days > 0)) return bars;
  const add = (from, to, text) => bars.push({
    label: text,
    sales: orders.filter(o => orderDay(o) >= from && orderDay(o) <= to).reduce((sum, o) => sum + saleAmount(o), 0)
  });
  if (days <= 14) {
    for (let i = 0; i < days; i++) add(addDays(first, i), addDays(first, i), label(addDays(first, i), { day: 'numeric', month: 'short' }));
  } else if (days <= 92) {
    for (let i = 0; i < days; i += 7) {
      const to = addDays(first, Math.min(i + 6, days - 1));
      add(addDays(first, i), to, `${label(addDays(first, i), { day: 'numeric', month: 'short' })} – ${label(to, { day: 'numeric', month: 'short' })}`);
    }
  } else {
    for (let month = first.slice(0, 7); month <= end.slice(0, 7); month = addDays(`${month}-28`, 5).slice(0, 7)) {
      add(`${month}-01`, `${month}-31`, label(`${month}-01`, { month: 'short', year: '2-digit' }));
    }
  }
  return bars.slice(-12);
}
