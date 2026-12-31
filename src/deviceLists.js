// Short lists kept on the shopper's own device: products to compare, and products seen lately.
import { useSyncExternalStore } from 'react';

function deviceList(key, max, storage) {
  let ids = [];
  try { ids = JSON.parse(storage()?.getItem(key) || '[]').map(String).slice(0, max); } catch { ids = []; }
  const listeners = new Set();
  const save = (next) => {
    ids = next;
    try { storage()?.setItem(key, JSON.stringify(ids)); } catch { /* private window or full storage: kept until the page closes */ }
    listeners.forEach(l => l());
  };
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  return { max, get: () => ids, save, use: () => useSyncExternalStore(subscribe, () => ids) };
}

export const compareList = deviceList('ayu_compare', 3, () => window.sessionStorage);
export const recentList = deviceList('ayu_recent', 12, () => window.localStorage);

/** False when the list is already full. */
export function toggleCompare(id) {
  const ids = compareList.get();
  if (ids.includes(String(id))) compareList.save(ids.filter(i => i !== String(id)));
  else if (ids.length >= compareList.max) return false;
  else compareList.save([...ids, String(id)]);
  return true;
}
export const rememberSeen = (id) => {
  if (recentList.get()[0] !== String(id)) recentList.save([String(id), ...recentList.get().filter(i => i !== String(id))].slice(0, recentList.max));
};
export const pick = (ids, products) => ids.map(id => products.find(p => String(p.id) === id)).filter(Boolean);

/** Shows a product over the page (QuickView.jsx listens). */
export const quickView = (id) => window.dispatchEvent(new CustomEvent('quickView', { detail: id }));

/** Slides the cart open (App.jsx listens). */
export const openCart = () => window.dispatchEvent(new CustomEvent('openCart'));
