#!/usr/bin/env node
// Writes dist/sitemap.xml, dist/robots.txt, dist/catalog.json and one HTML file per page after `vite build`.
//
// Published products are read from Firestore (public read, via the REST API, so no credentials are
// needed). Shoppers load their products from catalog.json (see src/catalog.js).
// If Firestore can't be reached, a hosted build fails, so the previous version of the site stays up
// instead of one without products. On your own computer it is only a warning.
//
// The HTML files hold each page's title, text and picture for WhatsApp, Facebook and Google (see
// src/pageInfo.js). Pages without one, such as a product added since, get index.html from vercel.json.
//
// Site address: SITE_URL env var (e.g. https://health-care-ecommerce.vercel.app), else the domain in Store Settings
// if this shop really opens there, else the project's own address on Vercel.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { productSlug, LEGAL_PAGES } from '../src/routing.js';
import { PUBLISHED_STATUS, deduplicateProducts, isPublished, productsInCollection, withoutCost } from '../src/catalog.js';
import { storeCollections } from '../src/collections.js';
import { withProductBrand, withStoreName } from '../src/storeName.js';
import { htmlFor, pageInfo } from '../src/pageInfo.js';
import { sitePages } from '../src/design.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');

function readEnvFile() {
  const env = {};
  for (const name of ['.env', '.env.production', '.env.local', '.env.production.local']) {
    const file = path.join(root, name);
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  return env;
}

// Firestore REST values -> plain JS
function decode(v) {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('timestampValue' in v) return v.timestampValue;
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return null;
}
const decodeFields = (fields) => Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));

async function fetchJson(url, body) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(30000),
    ...(body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

async function loadFirestore(projectId) {
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const getDoc = async (p) => {
    try { return decodeFields((await fetchJson(`${base}/${p}`)).fields || {}); } catch { return null; }
  };
  // Changes made from a little before this moment are read again by the shopper's browser
  const savedAt = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const rows = await fetchJson(`${base}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'healthcare_products' }],
      where: { fieldFilter: { field: { fieldPath: 'status' }, op: 'EQUAL', value: { stringValue: PUBLISHED_STATUS } } }
    }
  });
  const products = rows.filter(r => r.document).map(({ document: d }) => {
    const { changedAt: _changedAt, ...product } = decodeFields(d.fields || {});
    return { ...product, id: d.name.split('/').pop(), _updated: d.updateTime };
  });
  const [settings, layout] = await Promise.all([
    getDoc('healthcare_store/aeon_settings'),
    getDoc('healthcare_store/aeon_layout')
  ]);
  return {
    savedAt,
    products,
    settings: withStoreName(settings?.data) || null,
    layout: withStoreName(layout?.data) || null
  };
}

const xmlEscape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/** Does this shop open at that address? A domain that isn't connected yet would send Google and customers nowhere. */
async function opensShop(address) {
  try {
    const list = await (await fetch(`${address}/catalog.json`, { signal: AbortSignal.timeout(8000) })).json();
    return Array.isArray(list.products);
  } catch { return false; }
}

const withHttps = (address) => String(address).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^/, 'https://');
async function siteAddress(env, settings) {
  if (env.SITE_URL) return withHttps(env.SITE_URL);
  const usual = withHttps(process.env.VERCEL_PROJECT_PRODUCTION_URL || 'health-care-ecommerce.vercel.app');
  if (!settings?.domain) return usual;
  const chosen = withHttps(settings.domain);
  if (chosen === usual || await opensShop(chosen)) return chosen;
  console.warn(`site address: ${chosen} (Store Settings) does not open this shop, so ${usual} is used`);
  return usual;
}

async function main() {
  if (!existsSync(distDir)) {
    console.error('dist/ not found. Run `vite build` first.');
    process.exit(1);
  }
  const env = { ...readEnvFile(), ...process.env };
  const projectId = env.VITE_FIREBASE_PROJECT_ID || 'healthcareecommerce';

  let live = { savedAt: null, products: [], settings: null, layout: null };
  try {
    live = await loadFirestore(projectId);
    console.log(`sitemap: ${live.products.length} product documents read from Firestore`);
  } catch (err) {
    console.warn(`sitemap: could not read Firestore (${err.message}); products left out`);
  }

  // Same rules as the storefront: only published products, one entry each
  const products = deduplicateProducts(live.products.filter(isPublished));
  const shown = products.map(({ _updated, ...p }) => withProductBrand(withoutCost(p)));
  if (products.length) {
    writeFileSync(path.join(distDir, 'catalog.json'), JSON.stringify({
      savedAt: live.savedAt,
      products: shown
    }));
    console.log(`catalogue: saved ${products.length} published products to dist/catalog.json`);
  } else if (process.env.VERCEL || process.env.CI) {
    console.error('catalogue: no products could be read, so this build is stopped and the current site stays up. Try again later.');
    process.exitCode = 1;
    return;
  }

  const domain = await siteAddress(env, live.settings);

  const collections = new Map(); // slug -> true
  for (const c of storeCollections(live.layout)) {
    if (productsInCollection(products, c.name, live.layout).length) collections.set(c.slug, true);
  }

  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: '/', priority: '1.0', changefreq: 'daily' },
    { loc: '/collections/all', priority: '0.9', changefreq: 'daily' },
    ...[...collections.keys()].filter(Boolean).sort().map(slug => ({ loc: `/collections/${encodeURIComponent(slug)}`, priority: '0.8', changefreq: 'weekly' })),
    ...products.map(p => ({
      loc: `/products/${encodeURIComponent(productSlug(p))}`,
      priority: '0.7',
      changefreq: 'weekly',
      lastmod: (p._updated || p.updatedAt || '').slice(0, 10) || today
    })),
    ...sitePages(live.layout).filter(p => !p.hidden).map(p => ({ loc: `/pages/${p.slug}`, priority: '0.5', changefreq: 'monthly' })),
    { loc: '/services', priority: '0.6', changefreq: 'monthly' },
    { loc: '/faq', priority: '0.5', changefreq: 'monthly' },
    ...Object.keys(LEGAL_PAGES).map(key => ({ loc: `/pages/${key}`, priority: '0.2', changefreq: 'yearly' }))
  ];

  const seen = new Set();
  const body = urls
    .filter(u => (seen.has(u.loc) ? false : seen.add(u.loc)))
    .map(u => `  <url><loc>${xmlEscape(domain + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`)
    .join('\n');

  writeFileSync(path.join(distDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
  writeFileSync(path.join(distDir, 'robots.txt'), [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    'Disallow: /checkout',
    'Disallow: /account',
    'Disallow: /track',
    '',
    `Sitemap: ${domain}/sitemap.xml`,
    ''
  ].join('\n'));
  console.log(`sitemap: wrote ${seen.size} URLs for ${domain} to dist/sitemap.xml and dist/robots.txt`);

  // One HTML file per page
  const index = path.join(distDir, 'index.html');
  const template = readFileSync(index, 'utf8');
  const facts = { products: shown, layout: live.layout, settings: live.settings, site: domain };
  const write = (address, route) => {
    const file = path.join(distDir, ...address.split('/').filter(Boolean), 'index.html');
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, htmlFor(template, pageInfo(route, facts), domain));
  };
  const safe = (slug) => /^[a-z0-9][a-z0-9_-]{0,180}$/.test(slug); // becomes a folder name
  let count = 0;
  const page = (address, route) => { write(address, route); count++; };
  for (const product of shown) if (safe(productSlug(product))) page(`/products/${productSlug(product)}`, { tab: 'catalog', product });
  for (const c of storeCollections(live.layout)) if (safe(c.slug) && collections.has(c.slug)) page(`/collections/${c.slug}`, { tab: 'catalog', category: c.name });
  page('/collections/all', { tab: 'catalog', category: 'All' });
  for (const tab of ['services', 'blog', 'faq']) page(`/${tab}`, { tab });
  for (const key of Object.keys(LEGAL_PAGES)) page(`/pages/${key}`, { tab: 'legal', legalPage: key });
  for (const p of sitePages(live.layout)) if (safe(p.slug) && !p.hidden) page(`/pages/${p.slug}`, { tab: 'page', pageSlug: p.slug });
  // Last: index.html is also sent for addresses without a file, so it doesn't name an address of its own
  writeFileSync(index, htmlFor(template, { ...pageInfo({ tab: 'home' }, facts), canonical: '' }, domain));
  console.log(`pages: wrote ${count + 1} HTML files with their own title, text and picture`);
}

main().catch((err) => {
  // Never fail the site build over the sitemap or page details: the shop works without them
  console.warn('sitemap: skipped:', err.message);
});
