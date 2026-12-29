import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEPARTMENTS, departmentsNamed, departmentsOf } from '../../src/departments.js';
import { collectionLabel } from '../../src/collections.js';
import { availableFirst, productsInCollection, searchProducts } from '../../src/catalog.js';
import { collectionSlug, findCategoryBySlug, slugify } from '../../src/routing.js';

const main = (title, category = 'Uncategorized') => departmentsOf({ title, category })[0];

test('products are placed by title, whatever category they were imported with', () => {
  assert.equal(main('Foldable Electric Wheelchair with Remote', 'Diagnostics'), 'Wheelchairs');
  assert.equal(main('Stair Climbing Wheel Chair Electric'), 'Wheelchairs');
  assert.equal(main('Semi Fowler Cot With Commode/Toilet Pot'), 'Hospital Beds & Mattresses');
  assert.equal(main('Vissco Cot Finger Splint'), 'Braces & Supports');
  assert.equal(main('Hospital Bedsheet - Premium'), 'Hospital Supplies & Uniforms');
  assert.equal(main('Vissco Eye Mask (Cool Gel)'), 'Physiotherapy & Pain Relief');
  assert.equal(main('Pulse Oximeter', 'Home Care'), 'Health Monitors');
  assert.equal(main('Vissco Cast shoe'), 'Braces & Supports');
  assert.equal(main('Something new', 'Health > Respiratory Care'), 'Respiratory Care');
  assert.equal(main('Something new'), undefined);
});

test('a commode wheelchair is in both places, main one first', () => {
  const chair = { id: 'w', title: 'Commode Wheelchair 609', category: '' };
  const stool = { id: 's', title: 'Commode Stool', category: '' };
  assert.deepEqual(departmentsOf(chair), ['Wheelchairs', 'Commode & Bathroom Aids']);
  assert.deepEqual(productsInCollection([chair, stool], 'Commode & Bathroom Aids').map(p => p.id), ['s', 'w']);
});

test('beds are listed before their accessories', () => {
  const list = ['Water Bed', 'Overbed Table', 'Semi Fowler Cot'].map(title => ({ title }));
  assert.deepEqual(productsInCollection(list, 'Hospital Bed').map(p => p.title), ['Semi Fowler Cot', 'Water Bed', 'Overbed Table']);
});

test('staff can place a product by choosing a department as its category', () => {
  assert.equal(main('Wheelchair cushion', 'Braces & Supports'), 'Braces & Supports');
});

test('saved menu names, old Shopify categories and web addresses lead to the department', () => {
  assert.equal(collectionLabel('walkers & WalkStick'), 'Walkers & Walking Sticks');
  assert.equal(collectionLabel('Hospital Bed Collection'), 'Hospital Beds & Mattresses');
  assert.equal(collectionLabel('Health & Beauty > Mobility > Wheelchairs'), 'Wheelchairs');
  assert.equal(collectionLabel('Home > Decor > Backrest Pillows'), 'Backrest Pillows');
  assert.equal(collectionLabel('All'), 'All');
  assert.equal(departmentsNamed('Mobility Aid').length, 2);
  const layout = { collectionsList: [{ name: 'Wheelchair', slug: 'wheelchair' }, { name: 'Festival Offers', slug: 'festival' }] };
  assert.equal(collectionSlug('Wheelchair', layout), 'wheelchairs');
  assert.equal(findCategoryBySlug('wheelchair', [], layout), 'Wheelchairs'); // older links still open
  assert.equal(collectionSlug('Festival Offers', layout), 'festival');
  for (const d of DEPARTMENTS) {
    assert.deepEqual(departmentsNamed(d.name), [d.name]);
    assert.equal(findCategoryBySlug(slugify(d.name), [], {}), d.name);
  }
});

test('search: every word must match, titles first', () => {
  const list = [
    { id: 'desc', title: 'Cushion', description: '<p>For any wheelchair</p>' },
    { id: 'chair', title: 'Electric Wheel Chair', description: '' },
    { id: 'bp', title: 'Omron Blood Pressure Monitor', description: '' }
  ];
  const ids = (q) => searchProducts(list, q).map(p => p.id);
  assert.deepEqual(ids('wheelchairs'), ['chair', 'desc']);
  assert.deepEqual(ids('electric wheel chair'), ['chair']);
  assert.deepEqual(ids('BP monitor'), ['bp']);
  assert.deepEqual(ids('zzz'), []);
  assert.deepEqual(ids(' '), ['desc', 'chair', 'bp']);
  assert.deepEqual(ids('c++ (x'), []);
});

test('sold-out products go last, in the same order', () => {
  const p = (id, stock) => ({ id, stock, inventoryPolicy: 'deny' });
  assert.deepEqual(availableFirst([p('a', 0), p('b', 2), p('c', 0), p('d', 1)]).map(x => x.id), ['b', 'd', 'a', 'c']);
});
