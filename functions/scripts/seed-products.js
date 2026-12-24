// Make sure every catalog product has its own healthcare_products document, so the
// placeOrder function can price it. Never overwrites an existing document (keeps stock and edits).
//
// Usage (from the functions folder, with admin credentials, e.g. `gcloud auth application-default login`):
//   node scripts/seed-products.js            -> dry run: shows what would be added
//   node scripts/seed-products.js --write    -> adds the missing product documents
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const write = process.argv.includes('--write');
initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'healthcareecommerce' });
const db = getFirestore();

const jsonUrl = new URL('../../src/data/importedProducts.json', import.meta.url);
const bundled = JSON.parse(readFileSync(jsonUrl, 'utf8'));

const legacySnap = await db.collection('healthcare_store').doc('aeon_products').get();
const legacy = legacySnap.exists && Array.isArray(legacySnap.data()?.data) ? legacySnap.data().data : [];

// Admin-edited legacy entries win over the bundled file
const candidates = new Map();
[...bundled, ...legacy].forEach(p => { if (p && p.id) candidates.set(String(p.id), { ...candidates.get(String(p.id)), ...p, id: String(p.id) }); });

const existing = new Set((await db.collection('healthcare_products').select().get()).docs.map(d => d.id));
const missing = [...candidates.values()].filter(p => !existing.has(p.id));
const unpriced = missing.filter(p => !(Number(p.price) > 0));

console.log(`Catalog candidates: ${candidates.size} | already in healthcare_products: ${existing.size} | missing: ${missing.length}`);
if (unpriced.length) console.log(`Warning: ${unpriced.length} missing products have no valid price and cannot be ordered: ${unpriced.slice(0, 10).map(p => p.id).join(', ')}${unpriced.length > 10 ? ', …' : ''}`);

if (!write) {
  console.log('Dry run only. Re-run with --write to add the missing documents.');
  process.exit(0);
}

let batch = db.batch();
let n = 0;
for (const p of missing) {
  batch.create(db.collection('healthcare_products').doc(p.id), p); // create() fails instead of overwriting
  if (++n % 400 === 0) { await batch.commit(); batch = db.batch(); console.log(`Added ${n}/${missing.length}`); }
}
await batch.commit();
console.log(`Done: added ${missing.length} product documents.`);
