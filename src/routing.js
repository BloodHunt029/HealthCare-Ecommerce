import { DEPARTMENTS, departmentsNamed } from './departments.js';

// URL scheme for the storefront. Plain JS (no React) so the sitemap script can use it too.
//
//   /                        home
//   /collections/all         full catalog
//   /collections/:slug       one collection / category
//   /products/:slug          product page
//   /services  /blog  /faq   content pages
//   /account                 customer account
//   /checkout                checkout
//   /track[/:orderId]        order tracking
//   /pages/:page             legal pages (terms, privacy, refund-policy, shipping-policy)
//   /admin                   staff panel (handled separately in App.jsx)

export const slugify = (s) => String(s || '')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/(^-|-$)/g, '');

export const productSlug = (p) => String(p?.seo?.slug || p?.handle || p?.id || '');

// A collection's URL handle: its department's if it is one, the admin-set slug if there is one, else derived from its name
export const collectionSlug = (name, layout) => {
  const departments = departmentsNamed(name);
  if (departments.length === 1) return slugify(departments[0]);
  const item = (layout?.collectionsList || []).find(c => String(c?.name || '').toLowerCase() === String(name || '').toLowerCase());
  return item?.slug || slugify(name);
};

export const LEGAL_PAGES = {
  terms: 'Terms & Conditions',
  privacy: 'Privacy Policy',
  'refund-policy': 'Returns & Refund Policy',
  'shipping-policy': 'Shipping & Delivery Policy'
};

const SIMPLE_TABS = { services: '/services', blog: '/blog', faq: '/faq', userPortal: '/account', checkout: '/checkout' };

export function pathFor({ tab, product, productId, category, layout, orderId, legalPage }) {
  if (tab === 'catalog') {
    if (product || productId) return `/products/${encodeURIComponent(product ? productSlug(product) : productId)}`;
    if (category && category !== 'All') return `/collections/${encodeURIComponent(collectionSlug(category, layout))}`;
    return '/collections/all';
  }
  if (SIMPLE_TABS[tab]) return SIMPLE_TABS[tab];
  if (tab === 'track') return orderId ? `/track/${encodeURIComponent(orderId)}` : '/track';
  if (tab === 'legal' && LEGAL_PAGES[legalPage]) return `/pages/${legalPage}`;
  if (tab === 'notfound') return null; // keep whatever unknown URL the visitor typed
  return '/';
}

const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

/** Turn a pathname into the storefront state it represents. */
export function parsePath(pathname) {
  const parts = String(pathname || '/').split('/').filter(Boolean).map(decode);
  if (parts.length === 0) return { tab: 'home' };
  const [first, second] = parts;
  switch (first) {
    case 'collections':
      return { tab: 'catalog', collectionSlug: second && second !== 'all' ? second : null };
    case 'catalog':
      return { tab: 'catalog', collectionSlug: null };
    case 'products':
      return second ? { tab: 'catalog', productSlug: second } : { tab: 'catalog', collectionSlug: null };
    case 'services': return { tab: 'services' };
    case 'blog': return { tab: 'blog' };
    case 'faq': return { tab: 'faq' };
    case 'account': return { tab: 'userPortal' };
    case 'checkout': return { tab: 'checkout' };
    case 'track': return { tab: 'track', orderId: second || '' };
    case 'pages': return LEGAL_PAGES[second] ? { tab: 'legal', legalPage: second } : { tab: 'notfound' };
    default: return { tab: 'notfound' };
  }
}

export function findProductBySlug(products, slug) {
  if (!slug || !Array.isArray(products)) return null;
  const s = String(slug).toLowerCase();
  return products.find(p => productSlug(p).toLowerCase() === s)
    || products.find(p => String(p?.id).toLowerCase() === s)
    || products.find(p => slugify(p?.title) === s)
    || null;
}

/** The collection / category name a slug refers to, or null. */
export function findCategoryBySlug(slug, products, layout) {
  if (!slug) return null;
  const s = String(slug).toLowerCase();
  const names = new Set();
  const department = DEPARTMENTS.find(d => slugify(d.name) === s);
  if (department) return department.name;
  (layout?.collectionsList || []).forEach(c => {
    if (c?.slug && String(c.slug).toLowerCase() === s) names.add(c.name);
  });
  if (names.size) return [...names][0];
  (layout?.collectionsList || []).forEach(c => c?.name && names.add(c.name));
  (layout?.navigationTabs || []).forEach(t => t?.collection && names.add(t.collection));
  (products || []).forEach(p => {
    if (p?.category) names.add(p.category);
    (Array.isArray(p?.collections) ? p.collections : []).forEach(c => names.add(c));
  });
  return [...names].find(n => slugify(n) === s) || null;
}
