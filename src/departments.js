// The shop's main categories ("departments").
//
// Products came from Shopify with 60 different categories, many blank. Each product is placed by
// its title, so new imports land in the right place too. To override this for one product, set its
// category in the admin to one of these names. Nothing here changes what is saved.

// `cover` picks the kind of product whose photo stands for the department
export const DEPARTMENTS = [
  { name: 'Wheelchairs', cover: /^foldable wheelchair(?!.*(kid|child|paed))/i, about: 'Manual, electric, reclining and commode wheelchairs for home, travel and daily care.' },
  { name: 'Hospital Beds & Mattresses', cover: /hospital bed for home/i, about: 'Manual and electric beds, medical and anti-bedsore mattresses, backrests and overbed tables.' },
  { name: 'Walkers & Walking Sticks', cover: /^adult walker/i, about: 'Walkers, rollators, walking sticks and crutches for steadier walking.' },
  { name: 'Commode & Bathroom Aids', cover: /^commode chair|commode chair/i, about: 'Commode chairs, shower chairs and toilet risers for safer bathroom use.' },
  { name: 'Adult Diapers & Underpads', cover: /adult diaper/i, about: 'Adult diapers, pull-ups, underpads and wipes.' },
  { name: 'Braces & Supports', cover: /knee (cap|support|brace)/i, about: 'Supports for the knee, back, neck, wrist, elbow, shoulder and ankle.' },
  { name: 'Respiratory Care', cover: /oxygen concentrator/i, about: 'Oxygen concentrators, nebulizers, steam vaporizers and breathing exercisers.' },
  { name: 'Health Monitors', cover: /blood pressure monitor/i, about: 'Blood pressure monitors, glucometers, thermometers, pulse oximeters and weighing scales.' },
  { name: 'Physiotherapy & Pain Relief', cover: /gel pack|hot & cold/i, about: 'Hot and cold packs, heating belts, massagers and exercise aids.' },
  { name: 'Women & Baby Care', cover: /breast pump/i, about: 'Breast pumps, feeding bottles, maternity pads and sanitary pads.' },
  { name: 'Protection & Hygiene', cover: /n95 mask/i, about: 'Masks, gloves, face shields, protective wear and sanitizers.' },
  { name: 'Hospital Supplies & Uniforms', cover: /doctor coat|scrubs/i, about: 'Bedsheets, gowns, scrubs, trays, stretchers and storage.' },
  { name: 'Setup Services', about: 'Equipment setup and help at home.' }
];

const [WHEELCHAIRS, BEDS, WALKERS, COMMODE, DIAPERS, BRACES, BREATHING, MONITORS, PHYSIO, WOMEN_BABY, HYGIENE, SUPPLIES, SERVICES] =
  DEPARTMENTS.map(d => d.name);

// First match wins, so the order matters: "Walker with Commode" is a walker, "Eye Mask (Cool Gel)" is not PPE
const TITLE_RULES = [
  [SERVICES, /\bservices?\b|^equipment setup$/],
  [SUPPLIES, /bed ?sheet/],
  [WOMEN_BABY, /breast pump|feeding bottle|sanitary|maternity pads/],
  [DIAPERS, /diaper|under ?pads?\b|\bwipes\b|bed protector/],
  [WHEELCHAIRS, /wheel ?chair/],
  [PHYSIO, /\bwax\b|hot & cold|heating belt|massager|exercise ball|stress ball|resistance band|active band|weight cuff|eye mask|cool eyes/],
  [BEDS, /over ?bed|fowler|hospital bed|\b(nursing|electric|hospital) cot\b|mattress|water bed|back ?rest|turning device/],
  [WALKERS, /walker|walking|crutch|\bstick\b|rollator/],
  [COMMODE, /commode|toilet|\bbath\b|shower/],
  [BREATHING, /oxygen|nebuli[sz]er|spirometer|vapori[sz]er|suction/],
  [MONITORS, /thermometer|oximeter|glucometer|blood (pressure|glucose)|stethoscope|weighing scale|weight machine/],
  [HYGIENE, /\bmask\b|gloves|saniti[sz]er|face shield|goggles|\bppe\b|shoe covers?\b|clean room shoes|sprayer|arm sleeves/],
  [SUPPLIES, /gown|doctor|\bnurse\b|scrub|lab coat|t-shirt|\btray\b|stretcher|storage bin|currett?age|^hospital$/],
  [BRACES, /support|brace|splint|belt|corset|binder|knee|ankle|sling|collar|cervical|immobili[sz]er|stocking|socks|insole|cushion|\bcast\b|finger cot|abdoset|posture|restrainer|bandage|\bwrist\b|\bhinged\b/]
];

// Other names for a department, used in saved menus, collections and older links
const ALIASES = {
  wheelchair: [WHEELCHAIRS],
  hospitalbed: [BEDS], bed: [BEDS], hospitalcot: [BEDS],
  walker: [WALKERS], walkersandwalkstick: [WALKERS], walkersandcrutche: [WALKERS],
  commodewheelchair: [COMMODE],
  adultdiaper: [DIAPERS], diaperandpad: [DIAPERS],
  rehabandortho: [BRACES], supportsandbrace: [BRACES],
  diagnostic: [MONITORS],
  surgicalsandppe: [HYGIENE],
  hospitalsupplie: [SUPPLIES],
  motherandbabycare: [WOMEN_BABY],
  mobilityaid: [WHEELCHAIRS, WALKERS]
};

const nameKey = (name) => String(name || '').split('>').pop().toLowerCase()
  .replace(/&/g, 'and').replace(/\bcollections?\b/g, '').replace(/[^a-z0-9]/g, '').replace(/s$/, '');
const BY_KEY = new Map([
  ...Object.entries(ALIASES),
  ...DEPARTMENTS.map(d => [nameKey(d.name), [d.name]])
]);

/** The departments a menu item, collection or old Shopify category refers to (usually one or none). */
export const departmentsNamed = (name) => BY_KEY.get(nameKey(name)) || [];

/** What to call a collection on the page: its department, or its own name without the Shopify path. */
export const collectionLabel = (name) => {
  const found = departmentsNamed(name);
  return found.length === 1 ? found[0] : String(name || '').split('>').pop().trim();
};

/** Bed accessories are listed after the beds themselves. */
export const isAccessory = (product) => /mattress|table|tray|back ?rest|turning device|water bed/i.test(String(product?.title || ''))
  && departmentsOf(product)[0] === BEDS;

const isDepartment = (name) => DEPARTMENTS.some(d => d.name === name);

/** The departments a product is shown in, main one first. */
export function departmentsOf(product) {
  const assigned = (Array.isArray(product?.collections) ? product.collections : []).filter(isDepartment);
  if (isDepartment(product?.category)) return [...new Set([product.category, ...assigned])];

  const title = String(product?.title || '').toLowerCase().trim();
  const main = TITLE_RULES.find(([, pattern]) => pattern.test(title))?.[0]
    || (departmentsNamed(product?.category).length === 1 ? departmentsNamed(product.category)[0] : null);
  // Wheelchairs and walkers with a commode belong in both places
  const also = (main === WHEELCHAIRS || main === WALKERS) && /commode|toilet|potty|shower/.test(title) ? [COMMODE] : [];
  return [...new Set([main, ...also, ...assigned].filter(Boolean))];
}
