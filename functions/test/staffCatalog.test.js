// The admin's saved product list: src/staffCatalog.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyDocs, changedSince, isUsable } from '../../src/staffCatalog.js';

const DAY = 24 * 60 * 60 * 1000;
const copy = { fullAt: DAY, newest: 5 * DAY, products: [{ id: 'a', title: 'A', price: 10 }, { id: 'b', title: 'B', price: 20 }] };

test('changed, new and deleted products are applied, and the newest change remembered', () => {
  const next = applyDocs(copy, [
    { id: 'a', data: { title: 'A', price: 11 }, changedAt: 6 * DAY },
    { id: 'b', data: { deleted: true }, changedAt: 7 * DAY },
    { id: 'c', data: { title: 'C' }, changedAt: 0 }
  ], { keep: true });
  assert.deepEqual(next.products, [{ id: 'a', title: 'A', price: 11 }, { id: 'c', title: 'C' }]);
  assert.equal(next.newest, 7 * DAY);
  assert.ok(changedSince(next).getTime() < 7 * DAY);
});

test('a change the server has not accepted is shown whole, but never kept', () => {
  const docs = [{ id: 'a', data: { price: 99 }, changedAt: 0, pending: true }];
  assert.deepEqual(applyDocs(copy, docs).products[0], { id: 'a', title: 'A', price: 99 });
  assert.deepEqual(applyDocs(copy, docs, { keep: true }).products, copy.products);
});

test('everything is downloaded again after a week, or when the copy is empty or from the future', () => {
  assert.ok(isUsable(copy, 2 * DAY));
  for (const [c, now] of [[copy, 9 * DAY], [copy, 0], [null, DAY], [{ fullAt: DAY, products: [] }, DAY]]) assert.ok(!isUsable(c, now));
});
