// Visitor counts with Google Analytics. Nothing is loaded until staff enter an ID (Online Store →
// Visitor counts) and the visitor agrees. Never sent: names, phone numbers, addresses, order
// numbers from page addresses, or anything done by staff.

export const isTrackingId = (id) => /^G-[A-Z0-9]{6,14}$/.test(String(id || ''));

const CHOICE = 'visit_counts';
export const visitChoice = () => { try { return localStorage.getItem(CHOICE); } catch { return null; } };
export function saveVisitChoice(allowed) {
  try { localStorage.setItem(CHOICE, allowed ? 'yes' : 'no'); } catch { /* asked again next time */ }
  window.dispatchEvent(new Event('visitChoice'));
}

/** The address of a page as it is reported: no order numbers, no search text, only where a campaign came from. */
export function reportedAddress(origin, pathname, search = '') {
  const path = pathname.replace(/^\/(track|account|checkout)\/.*$/, '/$1');
  const from = [...new URLSearchParams(search)].filter(([key]) => /^(utm_\w+|gclid|gbraid|wbraid)$/.test(key));
  return `${origin}${path}${from.length ? `?${new URLSearchParams(from)}` : ''}`;
}
/** Search words, without anything that could be a phone number or an email address. */
export const reportedSearch = (text) => String(text || '').trim().toLowerCase().replace(/\S+@\S+/g, '').replace(/[+\d][\d\s-]{6,}\d/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);

/** Products as Google Analytics wants them. Works for products, cart lines and order items. */
export const reportedItems = (list) => (list || []).map(p => ({
  item_id: String(p.id), item_name: String(p.title || p.name || '').slice(0, 100), price: Number(p.price) || 0, quantity: Number(p.qty) || 1,
  ...(p.brand && { item_brand: p.brand }), ...(p.category && { item_category: p.category }), ...(p.variant && { item_variant: String(p.variant) })
}));

let id = null; // set while visits are counted
let landing = typeof window === 'undefined' ? '' : window.location.search; // the shop tidies the address soon after loading
const send = function () { window.dataLayer.push(arguments); }; // Google's script needs `arguments`, not an array

export function startTracking(newId) {
  if (id === newId || !isTrackingId(newId)) return;
  id = newId;
  window[`ga-disable-${id}`] = false;
  if (document.querySelector('script[data-visits]')) return;
  window.dataLayer = window.dataLayer || [];
  send('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
  send('js', new Date());
  send('set', { page_location: reportedAddress(window.location.origin, window.location.pathname, landing) });
  send('config', id, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  const script = document.createElement('script');
  script.async = true;
  script.dataset.visits = '';
  script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.appendChild(script);
}

/** Stops counting. `forget`: the visitor said no, so Google's cookies go too. */
export function stopTracking({ forget = false } = {}) {
  if (id) window[`ga-disable-${id}`] = true;
  id = null;
  if (!forget) return;
  for (const name of document.cookie.split(';').map(c => c.split('=')[0].trim()).filter(n => /^_ga/.test(n))) {
    const parts = window.location.hostname.split('.');
    for (let i = 0; i < parts.length; i++) document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${parts.slice(i).join('.')}`;
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
  }
}

export function track(event, details = {}) {
  if (id) send('event', event, details);
}
export function trackPage() {
  if (!id) return;
  const page = { page_location: reportedAddress(window.location.origin, window.location.pathname, landing), page_title: document.title };
  landing = '';
  send('set', page);
  send('event', 'page_view', page);
}
/** An event about products, with their total value. */
export function trackItems(event, list, more = {}) {
  if (!id) return;
  const items = reportedItems(list);
  track(event, { currency: 'INR', value: Math.round(items.reduce((sum, i) => sum + i.price * i.quantity, 0) * 100) / 100, items, ...more });
}
