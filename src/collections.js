// The shop's collections ("categories"), shared by the website, the admin and the build scripts.
//
// The list saved by the admin (layout.collectionsList) decides which collections exist, their
// order, names, pictures and links. A collection linked to a department (see departments.js) fills
// itself from product titles; any other holds the products staff put in it.
//
// Lists saved before departments existed hold only a few collections. Until staff save the list
// again (which sets layout.collectionsComplete) the missing departments are added after them.

import { DEPARTMENTS, departmentsNamed, departmentsOf } from './departments.js';

export const slugify = (s) => String(s || '')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '');

const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const isStockPhoto = (url) => /images\.unsplash\.com/.test(String(url || ''));

export const departmentCollection = (d) => ({
  name: d.name, department: d.name, slug: slugify(d.name), image: '', description: d.about, hideOnHome: !d.cover, oldSlugs: []
});

const resolved = new WeakMap();

/** Every collection in the shop, in the order staff chose. */
export function storeCollections(layout) {
  if (layout && resolved.has(layout)) return resolved.get(layout);
  const complete = !!layout?.collectionsComplete;
  const list = [];
  for (const saved of Array.isArray(layout?.collectionsList) ? layout.collectionsList : []) {
    if (!saved?.name) continue;
    const named = departmentsNamed(saved.name);
    const department = saved.department !== undefined ? saved.department : named.length === 1 ? named[0] : null;
    const twin = department && list.find(c => c.department === department);
    if (twin) { // two old names for one department
      if (saved.slug && saved.slug !== twin.slug) twin.oldSlugs.push(saved.slug);
      continue;
    }
    const oldName = department && saved.department === undefined;
    const slug = (!oldName && saved.slug) || slugify(oldName ? department : saved.name);
    const about = DEPARTMENTS.find(d => d.name === department);
    list.push({
      ...saved,
      name: oldName ? department : String(saved.name).trim(),
      department: department || null,
      slug,
      image: isStockPhoto(saved.image) ? '' : saved.image || '',
      description: saved.description ?? about?.about ?? '',
      hideOnHome: saved.hideOnHome ?? !!(about && !about.cover),
      oldSlugs: [...new Set([...(saved.oldSlugs || []), saved.slug])].filter(s => s && s !== slug)
    });
  }
  if (!complete) {
    DEPARTMENTS.filter(d => !list.some(c => c.department === d.name)).forEach(d => list.push(departmentCollection(d)));
  }
  if (layout) resolved.set(layout, list);
  return list;
}

/** The collection a name refers to: its current name, its department, or an older name for it. */
export function findCollection(name, layout) {
  const list = storeCollections(layout);
  const exact = list.find(c => same(c.name, name));
  if (exact) return exact;
  const named = departmentsNamed(name);
  return (named.length === 1 && list.find(c => c.department === named[0])) || null;
}

/** What to call a collection on the page: its name in the admin, or its own name without the Shopify path. */
export function collectionLabel(name, layout) {
  const found = findCollection(name, layout);
  if (found) return found.name;
  const named = departmentsNamed(name);
  return named.length === 1 ? named[0] : String(name || '').split('>').pop().trim();
}

/** The picture for a collection: its own, or a typical product from it. */
export function collectionPicture(collection, items) {
  const cover = DEPARTMENTS.find(d => d.name === collection.department)?.cover;
  return collection.image || (items.find(p => cover?.test(p.title)) || items[0])?.image || '';
}

// ---------- Which products are in a collection ----------

// What product documents store. A department keeps its own name even after staff rename the collection.
const keyOf = (collection) => collection.department || collection.name;
const asList = (value) => (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
  .map(c => String(c).trim()).filter(Boolean);
const without = (value, key) => asList(value).filter(c => !same(c, key));

/** Is this product in the collection? */
export function isInCollection(product, collection) {
  if (collection.department) return departmentsOf(product).includes(collection.department);
  if (asList(product.notInCollections).some(c => same(c, collection.name))) return false;
  return same(product.category, collection.name) || asList(product.collections).some(c => same(c, collection.name));
}

/** The product fields to save so that a product is in a collection, or isn't. Null when nothing needs saving. */
export function membershipChange(product, collection, included) {
  if (isInCollection(product, collection) === included) return null;
  const key = keyOf(collection);
  const change = { collections: without(product.collections, key), notInCollections: without(product.notInCollections, key) };
  // Only written down when the title or category wouldn't already give the right answer
  if (isInCollection({ ...product, ...change }, collection) !== included) {
    change[included ? 'collections' : 'notInCollections'].push(key);
  }
  return change;
}

/** The product fields to save when a collection staff made themselves gets a new name. Null when the product isn't affected. */
export function renameChange(product, oldName, newName) {
  const change = {};
  for (const field of ['collections', 'notInCollections']) {
    const list = asList(product[field]);
    if (list.some(c => same(c, oldName))) change[field] = [...without(list, oldName), newName];
  }
  if (same(product.category, oldName)) change.category = newName;
  return Object.keys(change).length ? change : null;
}

/** Menu items and the home page spotlight refer to collections by name: the layout fields to save after a rename. */
export function renameInLayout(layout, collection, newName) {
  const refers = (name) => !!name && findCollection(name, layout)?.name === collection.name;
  const change = {};
  if ((layout.navigationTabs || []).some(t => refers(t.collection))) {
    change.navigationTabs = layout.navigationTabs.map(t => (refers(t.collection) ? { ...t, collection: newName } : t));
  }
  if (refers(layout.colWithImageCategory)) change.colWithImageCategory = newName;
  return change;
}

/** Why a collection can't be saved like this, or null. */
export function collectionProblem(collection, others) {
  if (!collection.name.trim()) return 'Enter a name.';
  if (same(collection.name, 'All') || collection.slug === 'all') return '"All" is already used for the full catalogue.';
  if (!collection.slug) return 'Enter a web address using letters or numbers.';
  if (others.some(c => same(c.name, collection.name))) return `There is already a collection called "${collection.name.trim()}".`;
  if (others.some(c => c.slug === collection.slug)) return `"${collection.slug}" is already the web address of another collection.`;
  return null;
}
