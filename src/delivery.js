// When an order would usually arrive, from the delivery times in the admin settings
// (the same ones as on the Shipping & Delivery page).

const lastNumber = (text, otherwise) => Number(String(text || '').match(/\d+/g)?.pop()) || otherwise;

/** The date this many working days from now; Sundays don't count. */
export function workingDaysFrom(date, days) {
  const day = new Date(date);
  for (let left = days; left > 0;) {
    day.setDate(day.getDate() + 1);
    if (day.getDay() !== 0) left--;
  }
  return day;
}

/** { text } for a 6-digit pincode, or { problem }. */
export function deliveryEstimate(pincode, settings, now = new Date()) {
  if (!/^[1-9]\d{5}$/.test(String(pincode || ''))) return { problem: 'Enter a 6-digit pincode.' };
  const local = /^60[01]/.test(pincode);
  const days = (local ? settings?.deliveryDaysLocal : settings?.deliveryDaysOther) || (local ? '1–2' : '3–7');
  const by = workingDaysFrom(now, lastNumber(days, local ? 2 : 7)).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  return { text: `Usually arrives by ${by}`, note: `${days} business days after we confirm your order` };
}
