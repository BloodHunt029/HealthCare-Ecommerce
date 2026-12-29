// Short facts for the top of a product page, read from what staff wrote about the product.
//
// Nothing is guessed. A fact is left out when the text gives two different answers: a wrong weight
// capacity is worse than none. Staff can settle it by adding a line such as "Weight capacity: 120 kg"
// to the product's specifications, which is used before the title and description.

const ENTITIES = { nbsp: ' ', amp: '&', quot: '"', lt: '<', gt: '>', '#39': "'" };

/** HTML or plain text -> its lines and bullet points */
const linesOf = (text) => String(text || '')
  .replace(/<\/(li|p|div|h\d|tr|td|th)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]*>/g, '')
  .replace(/&(nbsp|amp|quot|lt|gt|#39);/g, (_, name) => ENTITIES[name])
  .split(/[\n•]+/)
  .map(line => line.replace(/\s+/g, ' ').trim())
  .filter(Boolean);

const number = '(\\d+(?:\\.\\d+)?)';
const KG = new RegExp(`${number}\\s*(?:kgs?)?\\s*(?:(?:-|–|to)\\s*${number}\\s*)?kgs?\\b`, 'gi');

function weightCapacity(line) {
  const found = [];
  // Look only at the words around each number: a line often also gives the product's own weight
  for (const m of line.matchAll(KG)) {
    const before = line.slice(Math.max(0, m.index - 45), m.index).split(/[.;]\s/).pop();
    const after = line.slice(m.index + m[0].length, m.index + m[0].length + 28).split(/[.;,]/)[0];
    const about = /capacity|weight.?bearing|load.?bearing|supports?\b[^,]*(up ?to|users?|weight|approx)|max(imum|\.)?\s*(user|load)|withstand/i;
    const isCapacity = about.test(before) || /^\s*(weight |load )?(-|of )?\s*(weight|load|capacity)/i.test(after);
    if (!isCapacity || /(net|gross|product|chair|item|total|own) weight[^,]*$/i.test(before)) continue;
    found.push(m[2] ? `${m[1]}–${m[2]} kg` : `${m[1]} kg`);
  }
  return found;
}

// Ranges, and sizes also given in a second unit (which don't always agree), are left to the description
const measure = (label) => (line) => [...line.matchAll(new RegExp(`${label}\\s*(?:is|of)?\\s*[:\\-–]?\\s*${number}\\s*(cms?\\b|inch(?:es)?\\b|"|″|”)(?!\\s*(?:-|–|to\\b|\\())`, 'gi'))]
  .map(m => `${m[1]} ${/^c/i.test(m[2]) ? 'cm' : 'inches'}`);

function warranty(line) {
  if (/batter/i.test(line)) return []; // often covers only the battery
  return [
    ...line.matchAll(/(\d+)[ -]?(year|month)s?\s+(?:(?:manufacturer|company|full|limited)\s+)?(?:warranty|guarantee)/gi),
    ...line.matchAll(/warranty\s*(?:is|of|for|period)?\s*[:\-–]?\s*(\d+)[ -]?(year|month)s?/gi)
  ].map(m => `${m[1]} ${m[2].toLowerCase()}${Number(m[1]) === 1 ? '' : 's'}`);
}

const packSize = (line) => [...line.matchAll(/pack\s+of\s+(\d+)(\s+pairs)?|(\d+)\s*-?\s*(?:pcs|pieces?)\b/gi)]
  .map(m => `${m[1] || m[3]} ${m[2] ? 'pairs' : 'pieces'}`);

const FACTS = [
  ['Weight capacity', weightCapacity],
  ['Seat width', measure('seat width')],
  ['Seat height', measure('seat height')],
  ['Warranty', warranty]
];

/** The one answer the lines agree on, or null. */
const agreed = (lines, read) => {
  const answers = [...new Set(lines.flatMap(read))];
  return answers.length === 1 ? answers[0] : null;
};

/** [{ label, value }] for one product; empty when nothing is stated clearly. */
export function productHighlights(product) {
  const entered = linesOf(product?.specificationsText);
  const title = String(product?.title || '');
  const described = [title, ...linesOf(product?.description)];

  const facts = FACTS.map(([label, read]) => [label, agreed(entered, read) || agreed(described, read)]);
  // Read from the title only: descriptions mention other products and packs
  const electric = /\b(electric|motori[sz]ed|power wheelchair|battery operated|battery powered)\b/i.test(title);
  if (/wheel ?chair|\bcot\b|\bbed\b/i.test(title) && !/mattress|table|sheet|tray|protector/i.test(title)) {
    if (/semi.?electric/i.test(title)) facts.push(['Operation', 'Semi-electric']);
    else if (electric) facts.push(['Operation', 'Electric']);
    else if (/\bmanual\b/i.test(title)) facts.push(['Operation', 'Manual']);
  }
  if (/\bfold(able|ing)\b/i.test(title) && !/non.?fold/i.test(title)) facts.push(['Folds', 'Yes']);
  const packs = agreed([title], packSize);
  if (packs && parseInt(packs, 10) > 1) facts.push(['Pack', packs]);
  return facts.filter(([, value]) => value).map(([label, value]) => ({ label, value }));
}
