// The admin's collection list drives the website: src/collections.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { DEPARTMENTS } from '../../src/departments.js';
import { productsInCollection } from '../../src/catalog.js';
import { collectionSlug, findCategoryBySlug } from '../../src/routing.js';
import {
  collectionLabel, collectionProblem, findCollection, isInCollection, membershipChange, renameChange, renameInLayout, storeCollections
} from '../../src/collections.js';

// As saved in the live database before the departments existed
const old = {
  collectionsList: [
    { name: 'Hospital Bed', slug: 'hospital-bed', image: 'https://images.unsplash.com/photo-1' },
    { name: 'Wheelchair', slug: 'wheelchair', image: 'https://images.unsplash.com/photo-2' },
    { name: 'walkers & WalkStick', slug: 'walkers-walkstick' },
    { name: 'Diagnostics', slug: 'diagnostics' }
  ],
  navigationTabs: [{ id: 'home', label: 'Home' }, { id: 'c', label: 'Wheelchairs', collection: 'Wheelchair' }, { id: 'a', label: 'All', collection: 'All' }]
};
const complete = (list) => ({ ...old, collectionsList: list, collectionsComplete: true });
const names = (layout) => storeCollections(layout).map(c => c.name);

test('an old list of four shows every department, the four first', () => {
  assert.equal(names(old).length, DEPARTMENTS.length);
  assert.deepEqual(names(old).slice(0, 4), ['Hospital Beds & Mattresses', 'Wheelchairs', 'Walkers & Walking Sticks', 'Health Monitors']);
  assert.equal(storeCollections(old)[0].image, ''); // stock photos are not used
  assert.equal(names(undefined).length, DEPARTMENTS.length);
});

test('once saved by the admin the list is used as it is: order, deletions, names', () => {
  const [beds, chairs, ...rest] = storeCollections(old);
  const layout = complete([{ ...chairs, name: 'Wheel Chairs & More' }, ...rest]);
  assert.deepEqual(names(layout)[0], 'Wheel Chairs & More');
  assert.ok(!names(layout).includes(beds.name));
  // Still filled from product titles, still found by its old names and links
  const p = { id: '1', title: 'Foldable Wheelchair' };
  assert.deepEqual(productsInCollection([p], 'Wheel Chairs & More', layout), [p]);
  assert.equal(collectionLabel('Wheelchair', layout), 'Wheel Chairs & More');
  for (const slug of ['wheelchair', 'wheelchairs']) assert.equal(findCategoryBySlug(slug, [], layout), 'Wheel Chairs & More');
});

test('old web addresses keep opening after the list is saved again', () => {
  const layout = complete(storeCollections(old));
  assert.equal(findCategoryBySlug('walkers-walkstick', [], layout), 'Walkers & Walking Sticks');
  assert.equal(findCategoryBySlug('hospital-bed', [], layout), 'Hospital Beds & Mattresses');
  const [beds] = storeCollections(layout);
  assert.equal(collectionSlug('Hospital Bed', complete([{ ...beds, slug: 'beds' }])), 'beds');
});

test('adding and removing products by hand overrides the title', () => {
  const [chairs] = storeCollections(old).filter(c => c.department === 'Wheelchairs');
  const chair = { id: 'w', title: 'Foldable Wheelchair', category: 'Wheelchairs' };
  const out = { ...chair, ...membershipChange(chair, chairs, false) };
  assert.deepEqual(productsInCollection([out], 'Wheelchairs', old), []);
  assert.deepEqual(membershipChange(out, chairs, true), { collections: [], notInCollections: [] });
  assert.equal(membershipChange(chair, chairs, true), null);

  const mask = { id: 'm', title: 'N95 Mask' };
  const added = { ...mask, ...membershipChange(mask, chairs, true) };
  assert.deepEqual(added.collections, ['Wheelchairs']);
  assert.ok(isInCollection(added, chairs));
});

test('a collection staff made holds only the products they put in it', () => {
  const offers = { name: 'Diwali Offers', department: null, slug: 'diwali', image: '', description: '', hideOnHome: false, oldSlugs: [] };
  const layout = complete([offers]);
  const p = { id: '1', title: 'Knee Cap', tags: 'offers', category: 'Knee' };
  assert.deepEqual(productsInCollection([p], 'Diwali Offers', layout), []); // no guessing from keywords
  const added = { ...p, ...membershipChange(p, offers, true) };
  assert.deepEqual(productsInCollection([added], 'Diwali Offers', layout), [added]);
  assert.deepEqual(renameChange(added, 'Diwali Offers', 'Pongal Offers'), { collections: ['Pongal Offers'] });
  assert.equal(renameChange(p, 'Diwali Offers', 'Pongal Offers'), null);
  // One whose name is another word for a department stays its own collection
  assert.equal(findCollection('Diagnostics', complete([{ ...offers, name: 'Diagnostics' }])).department, null);
});

test('renaming updates menu items that open the collection, and no others', () => {
  const chairs = findCollection('Wheelchair', old);
  assert.deepEqual(renameInLayout(old, chairs, 'Chairs').navigationTabs.map(t => t.collection), [undefined, 'Chairs', 'All']);
  assert.deepEqual(renameInLayout(old, findCollection('Respiratory Care', old), 'Oxygen'), {});
});

test('names and web addresses must be unique and usable', () => {
  const list = storeCollections(old);
  const make = (name, slug) => collectionProblem({ name, slug }, list);
  assert.equal(make('Offers', 'offers'), null);
  for (const bad of [make('', 'x'), make('All', 'every'), make('Offers', 'all'), make('ആ', ''), make('wheelchairs ', 'x'), make('Offers', 'wheelchairs')]) assert.ok(bad);
});
