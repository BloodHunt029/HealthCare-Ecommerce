import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productHighlights } from '../../src/highlights.js';

const facts = (product) => Object.fromEntries(productHighlights(product).map(h => [h.label, h.value]));

test('reads clearly stated facts from the title and description', () => {
  assert.deepEqual(facts({
    title: 'Foldable Electric Wheelchair',
    description: '<ul><li>Weight Capacity: Supports up to 120 kg</li><li>Net Weight: 25kg</li><li>Seat Width: 48 cm</li></ul><p>Warranty: 2 Years</p>'
  }), { 'Weight capacity': '120 kg', 'Seat width': '48 cm', Warranty: '2 years', Operation: 'Electric', Folds: 'Yes' });
  assert.equal(facts({ title: 'Cot', description: 'Load Capacity: 230 - 250 Kgs' })['Weight capacity'], '230–250 kg');
});

test('says nothing when the text disagrees with itself', () => {
  assert.equal(facts({ title: 'Wheelchair with 120KG Weight Capacity', description: 'Weight capacity: 100kg' })['Weight capacity'], undefined);
  assert.equal(facts({ title: 'Chair', description: 'Seat width: 18.5 inches (44 cm)' })['Seat width'], undefined);
  assert.equal(facts({ title: 'Chair', description: 'Seat height: 15.75" – 23.62" adjustable' })['Seat height'], undefined);
});

test("the product's own weight and battery-only warranties are not mistaken for these facts", () => {
  assert.deepEqual(facts({ title: 'Wheelchair', description: '<p>Net Weight: 18 kg</p><p>Lithium battery has warranty of 1 year</p>' }), {});
  assert.deepEqual(facts({ title: 'Wheelchair 692 Non-Foldable' }), {});
});

test('what staff enter in the specifications wins', () => {
  assert.equal(facts({ title: 'Wheelchair 120KG Capacity', specificationsText: '• Weight capacity: 110 kg', description: 'Weight capacity: 100 kg' })['Weight capacity'], '110 kg');
});

test('pack sizes', () => {
  assert.equal(facts({ title: 'Shoe Covers - Pack of 12 Pairs' }).Pack, '12 pairs');
  assert.equal(facts({ title: 'UnderPads - 10pcs' }).Pack, '10 pieces');
  assert.equal(facts({ title: 'Napkins - 8Pcs (Pack of 3)' }).Pack, undefined);
});
