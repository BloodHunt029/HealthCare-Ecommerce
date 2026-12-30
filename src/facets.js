// Filters that matter for medical equipment, read from the same facts as the product page
// (see highlights.js). A product whose text doesn't state a fact is left out once that filter is used.
import { productHighlights } from './highlights.js';

const facts = new WeakMap();
const factsOf = (product) => {
  if (!facts.has(product)) facts.set(product, Object.fromEntries(productHighlights(product).map(h => [h.label, h.value])));
  return facts.get(product);
};
const inches = (width) => (width ? parseFloat(width) / (/cm/i.test(width) ? 2.54 : 1) : 0);
const holds = (kg) => (f) => parseFloat(f['Weight capacity']) >= kg; // of "100–120 kg", only 100 is certain

export const FACETS = [
  { id: 'weight', label: 'Weight capacity', any: 'Any weight', options: [
    { id: '100', label: '100 kg or more', test: holds(100) }, { id: '120', label: '120 kg or more', test: holds(120) }, { id: '150', label: '150 kg or more', test: holds(150) }] },
  { id: 'width', label: 'Seat width', any: 'Any width', options: [
    { id: 'narrow', label: 'Up to 17 inches', test: (f) => inches(f['Seat width']) > 0 && inches(f['Seat width']) <= 17.2 },
    { id: 'standard', label: '17 to 19 inches', test: (f) => inches(f['Seat width']) > 17.2 && inches(f['Seat width']) <= 19 },
    { id: 'wide', label: 'Over 19 inches', test: (f) => inches(f['Seat width']) > 19 }] },
  { id: 'operation', label: 'Operation', any: 'Manual or electric', options: [
    { id: 'manual', label: 'Manual', test: (f) => f.Operation === 'Manual' }, { id: 'electric', label: 'Electric', test: (f) => /electric/i.test(f.Operation || '') }] },
  { id: 'folds', label: 'Folding', any: 'Any', options: [{ id: 'yes', label: 'Folds', test: (f) => f.Folds === 'Yes' }] }
];

const chosenOption = (facet, chosen) => facet.options.find(o => o.id === chosen?.[facet.id]);

export const matchesFacets = (product, chosen) => FACETS.every(f => {
  const option = chosenOption(f, chosen);
  return !option || option.test(factsOf(product));
});

/** The filters worth offering for these products, each choice with how many it would leave. */
export function facetsFor(products, chosen = {}) {
  return FACETS.map(facet => {
    const others = products.filter(p => matchesFacets(p, { ...chosen, [facet.id]: undefined }));
    const options = facet.options.map(o => ({ ...o, count: others.filter(p => o.test(factsOf(p))).length }))
      .filter(o => o.count > 0 || o.id === chosen[facet.id]);
    const stated = products.filter(p => facet.options.some(o => o.test(factsOf(p)))).length;
    return { ...facet, options, stated };
  }).filter(f => f.options.length > 0 && f.stated >= 3);
}
