// What shoppers usually need together with a product.
import { departmentsOf, isAccessory } from './departments.js';
import { availableFirst } from './catalog.js';

const PAIRS = [
  { department: 'Hospital Beds & Mattresses', main: (p) => !isAccessory(p), add: [/mattress(?!.*(cover|pump))/i, /over ?bed table/i, /bed ?sheet/i, /under ?pads?/i] },
  { department: 'Wheelchairs', main: () => true, add: [/ring|coccyx|seat cushion/i, /back ?rest|back support/i, /under ?pads?/i] },
  { department: 'Adult Diapers & Underpads', main: (p) => /diaper|pull/i.test(p.title), add: [/under ?pads?/i, /wipes/i, /gloves/i] },
  { department: 'Commode & Bathroom Aids', main: () => true, add: [/wipes/i, /gloves/i, /walking stick/i] },
  { department: 'Respiratory Care', main: (p) => /concentrator|nebuli/i.test(p.title), add: [/oxygen cannula|nasal cannula/i, /nebuli[sz]er (kit|mask)/i, /oximeter/i] },
  { department: 'Walkers & Walking Sticks', main: () => true, add: [/knee (cap|support)/i, /commode chair/i] }
];

/** Up to 4 products to buy with this one: the first available match of each kind. */
export function goesWith(product, products) {
  const main = departmentsOf(product)[0];
  const pair = PAIRS.find(x => x.department === main && x.main(product));
  if (!pair) return [];
  const found = [];
  for (const kind of pair.add) {
    const match = availableFirst(products.filter(p => p.id !== product.id && kind.test(p.title) && !kind.test(product.title) && !found.includes(p)))[0];
    if (match) found.push(match);
  }
  return found.slice(0, 4);
}
