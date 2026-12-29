// Product catalogue rules shared by the app and the build scripts.
//
// Firestore's healthcare_products collection (one document per product) is the only source of
// products. Signed-in staff load everything. Shoppers load /catalog.json, the published products
// saved when the site was built, plus the documents whose `changedAt` is later than that: reading
// every product for every visitor would use up the database's daily limit. So every write to a
// product must set `changedAt`, and products are marked deleted rather than removed.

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
 * Products in a collection. If staff assigned products to it, exactly those are shown;
 * otherwise products are matched by keyword.
 */
export function productsInCollection(products, name) {
  if (!name || name === 'All') return products;
  const raw = String(name).toLowerCase().trim();
  const clean = raw.replace(/\b(collection|collections|page|items|store|highlight|highlights)\b/gi, '').trim();
  const sameName = (c) => c === raw || c === clean || (clean.length > 2 && c.includes(clean)) || (c.length > 2 && clean.includes(c));
  const category = (p) => String(p.category || '').toLowerCase().trim();

  const assigned = products.filter(p => category(p) === raw || category(p) === clean || collectionNames(p).some(sameName));
  if (assigned.length) return assigned;

  const words = clean.includes('bed') || clean === 'cot' ? ['bed', 'cot']
    : clean.includes('wheelchair') || clean.includes('wheel chair') ? ['wheelchair', 'wheel chair']
    : /walker|stick|crutch/.test(clean) ? ['walker', 'stick', 'crutch']
    : null;
  if (words) {
    return products.filter(p => {
      const text = [String(p.title || '').toLowerCase(), ...tagNames(p)];
      return words.some(w => text.some(t => t.includes(w)));
    });
  }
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
