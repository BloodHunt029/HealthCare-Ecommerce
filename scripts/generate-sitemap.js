#!/usr/bin/env node
// Writes dist/sitemap.xml and dist/robots.txt after `vite build`.
//
// Products and collections come from the bundled catalogue, overlaid with what is live in
// Firestore (public read, via the REST API, so no credentials are needed). If Firestore can't be
// reached, the bundled catalogue is used and a warning is printed; the build doesn't fail.
//
// Site address: SITE_URL env var (e.g. https://health-care-ecommerce.vercel.app), else the domain in Store Settings,
// else health-care-ecommerce.vercel.app.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { productSlug, slugify, LEGAL_PAGES } from '../src/routing.js';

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

async function fetchJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  return res.json();
}

async function loadFirestore(projectId) {
  const base = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
  const getDoc = async (p) => {
    try { return decodeFields((await fetchJson(`${base}/${p}`)).fields || {}); } catch { return null; }
  };
  const products = [];
  let pageToken = '';
  do {
    const page = await fetchJson(`${base}/healthcare_products?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
    for (const d of page.documents || []) {
      products.push({ id: d.name.split('/').pop(), ...decodeFields(d.fields || {}), _updated: d.updateTime });
    }
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  const [legacy, settings, layout] = await Promise.all([
    getDoc('healthcare_store/aeon_products'),
    getDoc('healthcare_store/aeon_settings'),
    getDoc('healthcare_store/aeon_layout')
  ]);
  return {
    products,
    legacyProducts: Array.isArray(legacy?.data) ? legacy.data : [],
    settings: settings?.data || null,
    layout: layout?.data || null
  };
}

const xmlEscape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const isLive = (p) => p && p.id && !['draft', 'archived'].includes(String(p.status || '').toLowerCase());

async function main() {
  if (!existsSync(distDir)) {
    console.error('dist/ not found. Run `vite build` first.');
    process.exit(1);
  }
  const env = { ...readEnvFile(), ...process.env };
  const projectId = env.VITE_FIREBASE_PROJECT_ID || 'healthcareecommerce';

  const bundled = JSON.parse(readFileSync(path.join(root, 'src/data/importedProducts.json'), 'utf8'));
  let live = { products: [], legacyProducts: [], settings: null, layout: null };
  try {
    live = await loadFirestore(projectId);
    console.log(`sitemap: ${live.products.length} product documents read from Firestore`);
  } catch (err) {
    console.warn(`sitemap: could not read Firestore (${err.message}); using the bundled catalogue only`);
  }

  // Same precedence as the app: bundled < legacy array < product documents
  const byId = new Map();
  for (const p of [...bundled, ...live.legacyProducts, ...live.products]) {
    if (p?.id) byId.set(p.id, { ...(byId.get(p.id) || {}), ...p });
  }
  const products = [...byId.values()].filter(isLive);

  const domain = (env.SITE_URL || (live.settings?.domain ? `https://${live.settings.domain}` : 'https://health-care-ecommerce.vercel.app'))
    .replace(/\/+$/, '').replace(/^(?!https?:\/\/)/, 'https://');

  const collections = new Map(); // slug -> true
  for (const c of live.layout?.collectionsList || []) {
    if (c?.name) collections.set(c.slug || slugify(c.name), true);
  }
  for (const p of products) {
    if (p.category) collections.set(slugify(p.category), true);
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
    { loc: '/services', priority: '0.6', changefreq: 'monthly' },
    { loc: '/blog', priority: '0.5', changefreq: 'weekly' },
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
}

main().catch((err) => {
  // Never fail the site build over the sitemap
  console.warn('sitemap: skipped:', err.message);
});
