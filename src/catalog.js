// Product catalogue rules shared by the app and the build scripts.
//
// Firestore's healthcare_products collection (one document per product) is the only source of
// products. Signed-in staff load everything (see staffCatalog.js). Shoppers load /catalog.json, the published products
// saved when the site was built, plus the documents whose `changedAt` is later than that: reading
// every product for every visitor would use up the database's daily limit. So every write to a
// product must set `changedAt`, and products are marked deleted rather than removed.

import { maxQuantity } from './cart.js';
import { departmentsNamed, departmentsOf, isAccessory } from './departments.js';
import { findCollection, isInCollection } from './collections.js';

/** Status a product needs before shoppers can load it (used in the Firestore query). */
export const PUBLISHED_STATUS = 'Active';

/** Can shoppers see and buy this product? Drafts, archived and unpriced products stay hidden. */
export const isPublished = (p) => !!p && p.status === PUBLISHED_STATUS && Number(p.price) > 0;

/** A product without what it cost the store: that lives in healthcare_product_costs, for staff only. */
export const withoutCost = (product) => {
  const { costPrice: _costPrice, ...rest } = product;
  return rest;
};

// Two imports of the same product share a handle (or, without one, a title)
export const getProductKey = (p) => {
  if (!p) return '';
  if (p.handle && String(p.handle).trim().length > 0) return String(p.handle).toLowerCase().trim();
  if (p.title && String(p.title).trim().length > 0) return String(p.title).toLowerCase().trim();
  return String(p.id || '');
};

/** One entry per product. The first CSV import (ids starting p_csv_) loses to any later copy. */
export const deduplicateProducts = (productsList) => {
  if (!Array.isArray(productsList)) return [];
  const map = new Map();
  productsList.forEach(p => {
    const key = getProductKey(p);
    if (!key) return;
    const existing = map.get(key);
    if (!existing) map.set(key, p);
    else map.set(key, String(p.id).startsWith('p_csv_') ? { ...p, ...existing } : { ...existing, ...p });
  });
  return Array.from(map.values());
};

/**
 * The list saved when the site was built, brought up to date with the products changed since.
 * A changed product that is no longer published (or was deleted) is taken out.
 */
export function applyChanges(saved, changed) {
  const byId = new Map(saved.map(p => [String(p.id), p]));
  changed.forEach(p => {
    if (isPublished(p)) byId.set(String(p.id), p);
    else byId.delete(String(p.id));
  });
  return deduplicateProducts([...byId.values()]);
}

/** Ids of every stored copy of a product, so deleting it removes all of them. */
export const allCopyIds = (storedProducts, id) => {
  const target = storedProducts.find(p => String(p.id) === String(id));
  if (!target) return [String(id)];
  const key = getProductKey(target);
  return storedProducts.filter(p => getProductKey(p) === key).map(p => String(p.id));
};

// ---------- Collections ----------

const collectionNames = (p) => {
  const list = Array.isArray(p.collections) ? p.collections : typeof p.collections === 'string' ? p.collections.split(',') : [];
  return list.map(c => String(c).toLowerCase().trim()).filter(Boolean);
};
const tagNames = (p) => {
  const list = Array.isArray(p.tags) ? p.tags : typeof p.tags === 'string' ? p.tags.split(',') : [];
  return list.map(t => String(t || '').toLowerCase().trim()).filter(Boolean);
};

/**
 * Products in a collection. The shop's departments (and other names for them) show every product
 * that belongs there, main products first. A collection staff made shows the products they put in it.
 * Any other name (an old Shopify category) matches categories, or keywords when there are none.
 */
export function productsInCollection(products, name, layout) {
  if (!name || name === 'All') return products;
  const collection = findCollection(name, layout);
  if (collection && !collection.department) return products.filter(p => isInCollection(p, collection));
  const departments = collection ? [collection.department] : departmentsNamed(name);
  if (departments.length) {
    const placed = products.map(p => [p, departmentsOf(p)]);
    const main = placed.filter(([, d]) => departments.includes(d[0]));
    return [
      ...main.filter(([p]) => !isAccessory(p)),
      ...main.filter(([p]) => isAccessory(p)),
      ...placed.filter(([, d]) => !departments.includes(d[0]) && d.some(x => departments.includes(x)))
    ].map(([p]) => p);
  }

  const raw = String(name).toLowerCase().trim();
  const clean = raw.replace(/\b(collection|collections|page|items|store|highlight|highlights)\b/gi, '').trim();
  const sameName = (c) => c === raw || c === clean || (clean.length > 2 && c.includes(clean)) || (c.length > 2 && clean.includes(c));
  const category = (p) => String(p.category || '').toLowerCase().trim();

  const assigned = products.filter(p => category(p) === raw || category(p) === clean || collectionNames(p).some(sameName));
  if (assigned.length) return assigned;

  return products.filter(p => (clean.length > 3 && category(p).includes(clean))
    || tagNames(p).some(t => t === raw || t === clean || (clean.length > 3 && (t.includes(clean) || clean.includes(t)))));
}

/** "Health & Beauty > Health Care > Wheelchairs" -> "Wheelchairs"; empty when there's no real category. */
export const categoryLabel = (category) => {
  const leaf = String(category || '').split('>').pop().trim();
  return /^uncategorized$/i.test(leaf) ? '' : leaf;
};

/** "AEONCARE", "AEON CARE" and "AeonCare" are one brand. */
export const brandKey = (brand) => String(brand || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Percent off MRP, or 0. */
export const discountPercent = (p) => (Number(p.mrp) > Number(p.price) ? Math.round((1 - p.price / p.mrp) * 100) : 0);

export const formatPrice = (n) => `₹${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

/** Ask Shopify's image server for a picture near the size shown, instead of the full original. */
export const imageUrl = (url, width) => {
  if (!/^https:\/\/cdn\.shopify\.com\//.test(String(url || ''))) return url;
  const u = new URL(url);
  u.searchParams.set('width', String(width));
  return u.toString();
};

// ---------- Search and order ----------

const SEARCH_WORDS = {
  cot: ['cot', 'hospital bed'], bed: ['bed', 'cot'], bp: ['bp', 'blood pressure'], sugar: ['glucometer', 'glucose'],
  temp: ['thermometer'], temperature: ['thermometer'], fever: ['thermometer'], o2: ['oxygen'], potty: ['commode', 'potty'],
  toilet: ['toilet', 'commode'], pampers: ['diaper'], stick: ['stick', 'cane'], cane: ['stick', 'cane']
};
// "wheel chairs" and "wheelchair" are the same search
const plain = (text) => String(text || '').toLowerCase().replace(/wheel\s+chair/g, 'wheelchair');
const startsWord = (text, word) => new RegExp(`(^|[^a-z0-9])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(text);

/** Products matching every word of a search, best matches first: title, then brand and category, then description. */
export function searchProducts(products, query) {
  const words = plain(query).split(/[^a-z0-9.]+/).filter(Boolean)
    .map(w => (w.length > 3 ? w.replace(/s$/, '') : w));
  if (!words.length) return products;
  return products
    .map(p => {
      const title = plain(p.title);
      const middle = plain([p.brand, p.category, p.sku, ...departmentsOf(p), ...tagNames(p)].join(' '));
      const description = plain(String(p.description || '').replace(/<[^>]*>/g, ' '));
      let score = 0;
      for (const word of words) {
        const options = SEARCH_WORDS[word] || [word];
        const inText = (text) => options.some(o => startsWord(text, o));
        const points = inText(title) ? 10 : inText(middle) ? 4 : inText(description) ? 1 : 0;
        if (!points) return null;
        score += points;
      }
      return { p, score };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score)
    .map(x => x.p);
}

const words = (text) => plain(text).split(/[^a-z]+/).filter(w => w.length > 3);
const vocabularies = new WeakMap();
const vocabulary = (products) => {
  if (!vocabularies.has(products)) {
    const count = new Map();
    products.forEach(p => new Set(words([p.title, p.brand, ...departmentsOf(p)].join(' '))).forEach(w => count.set(w, (count.get(w) || 0) + 1)));
    vocabularies.set(products, count);
  }
  return vocabularies.get(products);
};

/** How many letters to add, drop, change or swap to get from one word to the other. */
function editDistance(a, b) {
  let before = [], last = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(last[j] + 1, row[j - 1] + 1, last[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = last; last = row;
  }
  return last[b.length];
}

/** A search that finds nothing, with its misspelt words put right. Null when there's no better guess. */
export function correctedSearch(products, query) {
  const known = vocabulary(products);
  let changed = false;
  const fixed = plain(query).split(/\s+/).filter(Boolean).map(word => {
    if (word.length < 4 || /[^a-z]/.test(word) || searchProducts(products, word).length) return word;
    const allowed = word.length > 6 ? 2 : 1;
    let best = null;
    for (const [w, n] of known) {
      if (Math.abs(w.length - word.length) > allowed) continue;
      const d = editDistance(word, w);
      if (d <= allowed && (!best || d < best.d || (d === best.d && n > best.n))) best = { w, d, n };
    }
    if (best) changed = true;
    return best?.w || word;
  }).join(' ');
  return changed && searchProducts(products, fixed).length ? fixed : null;
}

/** The same order, with products that can't be bought right now moved to the end. */
export const availableFirst = (products) => [...products.filter(p => maxQuantity(p) > 0), ...products.filter(p => maxQuantity(p) === 0)];
