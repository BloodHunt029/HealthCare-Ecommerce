import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPublished, deduplicateProducts, allCopyIds, productsInCollection, categoryLabel, brandKey, discountPercent, imageUrl } from '../../src/catalog.js';
import { planCleanup, exportStatuses } from '../scripts/cleanup-products.js';

const older = { id: 'p_csv_bed', handle: 'bed', title: 'Bed', price: 999, collections: ['Hospital Bed'], category: 'Hospital Bed' };
const newer = { id: 'p_1', handle: 'Bed', title: 'Bed', price: 500, status: 'Active', category: 'Diagnostics' };

test('only Active, priced products are published', () => {
  assert.equal(isPublished(newer), true);
  assert.equal(isPublished({ ...newer, price: 0 }), false);
  for (const status of ['Draft', 'Archived', undefined]) assert.equal(isPublished({ ...newer, status }), false);
});

test('the newer copy wins whichever order copies arrive in', () => {
  for (const list of [[older, newer], [newer, older]]) {
    const out = deduplicateProducts(list);
    assert.equal(out.length, 1);
    assert.equal(out[0].id, 'p_1');
    assert.equal(out[0].price, 500);
  }
});

test('deleting a product covers every stored copy and nothing else', () => {
  const other = { id: 'p_2', handle: 'cane', title: 'Cane' };
  assert.deepEqual(allCopyIds([older, newer, other], 'p_1').sort(), ['p_1', 'p_csv_bed']);
  assert.deepEqual(allCopyIds([older, newer, other], 'unknown'), ['unknown']);
});

test('clean-up plan follows the export and never touches correct products', () => {
  const statuses = exportStatuses('Handle,Title,Status\nbed,"Bed, large",active\nold,Old,archived\nsolo,Solo,draft\nok,Ok,active\n');
  const plan = planCleanup([
    older, newer,
    { id: 'p_3', handle: 'old', title: 'Old', status: 'Active' },
    { id: 'p_csv_solo', handle: 'solo', title: 'Solo' },
    { id: 'p_4', handle: 'ok', title: 'Ok', status: 'Active' },
    { id: 'p1', title: 'Demo' }
  ], statuses);
  assert.deepEqual(plan.map(c => [c.id, c.set]), [
    ['p_1', { collections: ['Hospital Bed'], category: 'Hospital Bed' }],
    ['p_3', { status: 'Archived' }],
    ['p_csv_solo', { status: 'Draft' }],
    ['p1', { status: 'Draft' }]
  ]);
});

test('collections: departments show every matching product, others what staff assigned', () => {
  const chair = { id: 'a', title: 'Folding Wheelchair', category: 'Health > Wheelchairs' };
  const bed = { id: 'b', title: 'Fowler Cot', category: 'Uncategorized' };
  const ids = (list, name) => productsInCollection(list, name).map(p => p.id);
  assert.deepEqual(ids([chair, bed], 'All'), ['a', 'b']);
  assert.deepEqual(ids([chair, bed], 'Hospital Bed'), ['b']);
  assert.deepEqual(ids([chair, bed], 'Wheelchairs'), ['a']);
  // Adding one product to an old short collection must not hide the rest of the department
  assert.deepEqual(ids([{ ...chair, collections: ['Wheelchair'] }, { ...chair, id: 'c' }, bed], 'Wheelchair'), ['a', 'c']);
  assert.deepEqual(ids([chair, { ...bed, collections: ['Festival Offers'] }], 'Festival Offers'), ['b']);
});

test('display helpers', () => {
  assert.equal(categoryLabel('Health & Beauty > Health Care > Wheelchairs'), 'Wheelchairs');
  assert.equal(categoryLabel('Uncategorized'), '');
  assert.equal(brandKey('AEON CARE'), brandKey('AeonCare'));
  assert.equal(discountPercent({ price: 80, mrp: 100 }), 20);
  assert.equal(discountPercent({ price: 80, mrp: 0 }), 0);
  assert.equal(imageUrl('https://cdn.shopify.com/a.jpg?v=1', 400), 'https://cdn.shopify.com/a.jpg?v=1&width=400');
  assert.equal(imageUrl('https://example.com/a.jpg', 400), 'https://example.com/a.jpg');
});

test('saved list plus changes: edits, new, unpublished and deleted products', async () => {
  const { applyChanges } = await import('../../src/catalog.js');
  const p = (id, more) => ({ id, handle: id, title: id, price: 100, status: 'Active', ...more });
  const saved = [p('a'), p('b'), p('c'), p('d')];
  assert.deepEqual(applyChanges(saved, []), saved);
  const now = applyChanges(saved, [
    p('a', { price: 250 }), p('b', { status: 'Draft' }), p('c', { status: 'Archived', deleted: true }), p('e'), p('f', { status: 'Draft' })
  ]);
  assert.deepEqual(now.map(x => [x.id, x.price]), [['a', 250], ['d', 100], ['e', 100]]);
});
