import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartLines, cartTotals, findOption, isRental, priceRange } from '../../src/cart.js';
import * as server from '../src/pricing.js';
import { correctedSearch, searchProducts } from '../../src/catalog.js';
import { facetsFor, matchesFacets } from '../../src/facets.js';
import { deliveryEstimate, workingDaysFrom } from '../../src/delivery.js';
import { goesWith } from '../../src/goesWith.js';
import { homeSections } from '../../src/homeSections.js';
import { productsFromCsv } from '../../src/productCsv.js';

const cap = { id: 'cap', title: 'Knee Cap', price: 500, stock: 5, status: 'Active', optionName: 'Size', options: [
  { name: 'S', price: 500, mrp: 0, soldOut: false }, { name: 'XL', price: 650.5, mrp: 0, soldOut: false }, { name: 'XXL', price: 700, mrp: 0, soldOut: true }] };
const rent = { id: 'r', title: 'Manual Wheelchair for rent - Chennai', price: 4700, stock: 10, status: 'Active' };
const order = (items, products) => server.priceOrder({ items, products: new Map(products.map(p => [p.id, p])), discounts: [], settings: {} });

test('each size has its own price, the same for shopper and server', () => {
  const items = [{ id: 'cap', qty: 2, variant: 'XL', price: 1 }, { id: 'cap', qty: 1, variant: 'S', price: 1 }];
  const lines = cartLines(items, [cap], true);
  assert.deepEqual(lines.map(l => [l.price, l.problem]), [[650.5, null], [500, null]]);
  const total = order(items, [cap]);
  assert.equal(cartTotals(lines, {}, null).total, total.total);
  assert.deepEqual(total.items.map(i => [i.variant, i.price]), [['XL', 650.5], ['S', 500]]);
  assert.deepEqual(priceRange(cap), { from: 500, varies: true });
});

test('a missing, unknown or sold-out size, and a rental, can never be ordered', () => {
  for (const [product, variant] of [[cap, null], [cap, 'XS'], [cap, 'XXL'], [rent, null]]) {
    const items = [{ id: product.id, qty: 1, variant }];
    assert.ok(cartLines(items, [product], true)[0].problem);
    assert.throws(() => order(items, [product]), server.PricingError);
  }
  assert.throws(() => order([{ id: 'cap', qty: 3, variant: 'S' }, { id: 'cap', qty: 3, variant: 'XL' }], [cap]), /stock/i);
  for (const f of ['hasOptions', 'findOption', 'isRental']) assert.equal(typeof server[f], 'function', `${f} on the server`);
  assert.equal(findOption({ options: [] }, 'S'), null);
  assert.ok(!isRental({ title: 'Parental control monitor' }) && !isRental({ title: 'Current meter' }));
});

const catalogue = ['Foldable Wheelchair', 'Electric Wheelchair', 'Oxygen Concentrator', 'Hospital Bed for Home', 'Digital Thermometer', 'Adult Diapers'].map((title, i) => ({ id: String(i), title, price: 10, stock: 1 }));
test('misspelt searches find the right products; good or hopeless ones are left alone', () => {
  for (const [typed, fixed] of [['wheelchiar', 'wheelchair'], ['whelchair', 'wheelchair'], ['oxigen concentrater', 'oxygen concentrator'], ['termometer', 'thermometer'], ['electric weelchair', 'electric wheelchair']]) {
    assert.equal(correctedSearch(catalogue, typed), fixed);
    assert.ok(searchProducts(catalogue, fixed).length);
  }
  assert.equal(correctedSearch(catalogue, 'wheelchair'), null);
  assert.equal(correctedSearch(catalogue, 'zzzzqqqq'), null);
  assert.equal(correctedSearch([], 'wheelchiar'), null);
});

test('health filters use only what is stated, and count correctly', () => {
  const chair = (id, title, specificationsText) => ({ id, title, specificationsText });
  const list = [chair(1, 'Foldable Wheelchair', 'Weight capacity: 100 kg\nSeat width: 18 inches'), chair(2, 'Electric Wheelchair', 'Weight capacity: 120 kg\nSeat width: 46 cm'),
    chair(3, 'Wheelchair', 'Weight capacity: 100-150 kg\nSeat width: 16 inches'), chair(4, 'Manual Wheelchair', '')];
  assert.deepEqual(list.filter(p => matchesFacets(p, { weight: '120' })).map(p => p.id), [2]); // "100–150" may only hold 100
  assert.deepEqual(list.filter(p => matchesFacets(p, { width: 'standard' })).map(p => p.id), [1, 2]);
  assert.deepEqual(list.filter(p => matchesFacets(p, { operation: 'electric', weight: '100' })).map(p => p.id), [2]);
  assert.equal(facetsFor(list).find(f => f.id === 'weight').options.find(o => o.id === '100').count, 3);
  assert.equal(facetsFor(list).some(f => f.id === 'folds'), false); // stated for one product only
});

test('delivery dates skip Sundays and use the times in the settings', () => {
  const saturday = new Date(2027, 0, 2, 10);
  assert.equal(workingDaysFrom(saturday, 2).getDate(), 5);
  assert.match(deliveryEstimate('600095', {}, saturday).text, /5 Jan/);
  assert.match(deliveryEstimate('560001', { deliveryDaysOther: '4 to 5' }, saturday).text, /8 Jan/);
  assert.ok(deliveryEstimate('6000', {}).problem);
});

test('a bed goes with a mattress and table, never with itself or something sold out', () => {
  const p = (id, title, stock = 3) => ({ id, title, stock, price: 10 });
  const bed = p('b', 'Hospital Bed for Home');
  const found = goesWith(bed, [bed, p('m0', 'Medical Mattress for Hospital Bed', 0), p('m', 'Medical Mattress'), p('t', 'Overbed Table'), p('w', 'Wheelchair')]);
  assert.deepEqual(found.map(x => x.id), ['m', 't']);
  assert.deepEqual(goesWith(p('g', 'Doctor Coat'), [bed]), []);
});

test('new home sections appear once, until staff save the order themselves', () => {
  assert.deepEqual(homeSections({ sectionsOrder: ['hero', 'banner', 'featured', 'trust'] }), ['hero', 'banner', 'offers', 'recent', 'featured', 'brands', 'trust']);
  assert.deepEqual(homeSections({ sectionsOrder: ['hero'], homeSectionsAdded: true }), ['hero']);
});

test('sizes are read from Shopify files', () => {
  const { products } = productsFromCsv('Handle,Title,Option1 Name,Option1 Value,Option2 Name,Option2 Value,Variant Price,Variant Compare At Price\nbelt,Belt,Size,S,Colour,Blue,100,150\nbelt,,,L,,Blue,120,\nplain,Plain,Title,Default Title,,,50,');
  assert.deepEqual(products[0].options, [{ name: 'S / Blue', price: 100, mrp: 150, soldOut: false }, { name: 'L / Blue', price: 120, mrp: 0, soldOut: false }]);
  assert.equal(products[0].optionName, 'Size / Colour');
  assert.equal(products[0].price, 100);
  assert.equal('options' in products[1], false);
});
