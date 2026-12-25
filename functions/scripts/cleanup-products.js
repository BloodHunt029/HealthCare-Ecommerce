// One-time catalogue clean-up. Only changes status, category and collections; deletes nothing.
//   1. Products archived in the original store export but imported as Active -> Archived
//   2. Products that exist only as the first import (no status) -> their status in the export
//   3. Demo products p1-p6 -> Draft
//   4. Collections assigned to the older copy of a product -> copied to the copy shoppers see
//
// Usage (from the functions folder):
//   node scripts/cleanup-products.js <products_export.csv>          -> preview, changes nothing
//   node scripts/cleanup-products.js <products_export.csv> --write  -> saves a backup, then applies
//                                                                      (needs admin credentials)
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { getProductKey } from '../../src/catalog.js';

const PROJECT = process.env.GCLOUD_PROJECT || 'healthcareecommerce';
// Owner's decisions that differ from the export (rentals are not offered)
const OVERRIDES = { '5s-oxygen-concentrator-5-litre-rent': 'Draft' };
const STATUS = { active: 'Active', draft: 'Draft', archived: 'Archived' };

export function parseCsv(text) {
  const rows = [];
  let row = [], val = '', quoted = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { val += '"'; i++; }
      else if (c === '"') quoted = false;
      else val += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(val); val = ''; }
    else if (c === '\n') { row.push(val.replace(/\r$/, '')); rows.push(row); row = []; val = ''; }
    else val += c;
  }
  if (val || row.length) { row.push(val); rows.push(row); }
  return rows;
}

export function exportStatuses(csvText) {
  const [head, ...rows] = parseCsv(csvText);
  const [h, t, s] = ['Handle', 'Title', 'Status'].map(n => head.indexOf(n));
  if (h < 0 || t < 0 || s < 0) throw new Error('This CSV has no Handle, Title and Status columns.');
  const out = new Map();
  rows.forEach(r => { if (r[t] && r[h]) out.set(r[h].toLowerCase().trim(), STATUS[String(r[s]).toLowerCase()]); });
  return out;
}

/** @returns {Array<{id, title, reason, before, set}>} */
export function planCleanup(products, statuses) {
  const groups = new Map();
  products.forEach(p => { const k = getProductKey(p); groups.set(k, [...(groups.get(k) || []), p]); });
  const plan = [];
  const add = (p, reason, set) => plan.push({
    id: p.id, title: p.title, reason, set,
    before: Object.fromEntries(Object.keys(set).map(k => [k, p[k] ?? null]))
  });
  for (const [key, copies] of groups) {
    const older = copies.find(p => p.id.startsWith('p_csv_'));
    const main = copies.find(p => p !== older) || older;
    const original = OVERRIDES[key] || statuses.get(key);
    if (/^p[1-6]$/.test(main.id)) {
      if (main.status !== 'Draft') add(main, 'demo product', { status: 'Draft' });
    } else if (!main.status && original) {
      add(main, 'first import only', { status: original });
    } else if (main.status === 'Active' && original === 'Archived') {
      add(main, 'archived in export', { status: 'Archived' });
    }
    if (older && main !== older && older.collections?.length && !main.collections?.length) {
      add(main, 'collection from older copy', { collections: older.collections, category: older.category });
    }
  }
  return plan;
}

const decode = (v) => {
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return v.doubleValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('arrayValue' in v) return (v.arrayValue.values || []).map(decode);
  if ('mapValue' in v) return decodeFields(v.mapValue.fields || {});
  return null;
};
const decodeFields = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));

async function readProducts() {
  const url = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/healthcare_products?pageSize=300`;
  const out = [];
  let token = '';
  do {
    const res = await fetch(url + (token ? `&pageToken=${encodeURIComponent(token)}` : ''), { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`Could not read products: ${res.status}`);
    const page = await res.json();
    (page.documents || []).forEach(d => out.push({ ...decodeFields(d.fields || {}), id: d.name.split('/').pop() }));
    token = page.nextPageToken || '';
  } while (token);
  return out.filter(p => !p.deleted);
}

async function main() {
  const [csvPath] = process.argv.slice(2).filter(a => !a.startsWith('--'));
  if (!csvPath) throw new Error('Give the path of the products export CSV.');
  const products = await readProducts();
  const plan = planCleanup(products, exportStatuses(readFileSync(csvPath, 'utf8')));

  const counts = {};
  plan.forEach(c => { counts[c.reason] = (counts[c.reason] || 0) + 1; });
  console.log(`${products.length} product records read, ${plan.length} changes planned:`, counts);
  plan.forEach(c => console.log(`- [${c.reason}] ${c.title} (${c.id}): ${JSON.stringify(c.before)} -> ${JSON.stringify(c.set)}`));

  if (!process.argv.includes('--write')) {
    console.log('Preview only. Nothing was changed.');
    return;
  }
  const { initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');
  initializeApp({ projectId: PROJECT });
  const db = getFirestore();
  const backup = `products-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
  writeFileSync(backup, JSON.stringify(products));
  console.log(`Backup saved to ${backup}`);
  const batch = db.batch(); // all changes apply together or not at all
  plan.forEach(c => batch.update(db.collection('healthcare_products').doc(c.id), { ...c.set, changedAt: new Date() }));
  await batch.commit();
  console.log(`Done: ${plan.length} changes applied.`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(err => { console.error(err.message); process.exit(1); });
}
