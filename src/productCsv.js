// Products from a CSV file (Shopify's export format, or this admin's own export).
// Only what the file really says is returned: a missing column or an empty cell changes nothing.
import { slugify } from './collections.js';

/** Rows of cells; handles quotes, commas and line breaks inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  const endRow = () => {
    row.push(cell.trim());
    if (row.some(c => c !== '')) rows.push(row);
    row = []; cell = '';
  };
  const source = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === '"') {
      if (quoted && source[i + 1] === '"') { cell += '"'; i++; }
      else quoted = !quoted;
    } else if (char === ',' && !quoted) { row.push(cell.trim()); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && source[i + 1] === '\n') i++;
      endRow();
    } else cell += char;
  }
  if (cell || row.length) endRow();
  return rows;
}

const COLUMNS = {
  handle: ['handle'], title: ['title'], description: ['body (html)', 'description', 'body'], brand: ['vendor', 'brand'],
  category: ['product category', 'type', 'category'], tags: ['tags'], sku: ['variant sku', 'sku'], barcode: ['variant barcode', 'barcode'],
  stock: ['variant inventory qty', 'inventory qty', 'stock'], policy: ['variant inventory policy', 'inventory policy'],
  price: ['variant price', 'price'], mrp: ['variant compare at price', 'compare at price', 'mrp'],
  image: ['image src', 'image', 'variant image'], position: ['image position'], costPrice: ['cost per item', 'cost'], status: ['status'],
  option1Name: ['option1 name'], option2Name: ['option2 name'], option3Name: ['option3 name'], option1: ['option1 value'], option2: ['option2 value'], option3: ['option3 value']
};
const STATUS = { active: 'Active', draft: 'Draft', archived: 'Archived' };
const number = (v) => {
  const n = v === '' ? NaN : Number(String(v).replace(/[₹,\s]/g, ''));
  return Number.isFinite(n) ? n : undefined;
};

/** @returns {{ products: object[], hasStock: boolean, problem: string|null }} */
export function productsFromCsv(text) {
  const [head, ...rows] = parseCsv(text);
  const headers = (head || []).map(h => h.toLowerCase());
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([field, names]) => [field, names.map(n => headers.indexOf(n)).find(i => i >= 0) ?? -1]));
  if (!rows.length) return { products: [], hasStock: false, problem: 'The file is empty.' };
  if (at.title < 0) return { products: [], hasStock: false, problem: 'The file has no "Title" column.' };

  const products = [];
  const byHandle = new Map();
  for (const row of rows) {
    const cell = (field) => (at[field] >= 0 ? row[at[field]] || '' : '');
    const title = cell('title');
    const handle = cell('handle') || (title && slugify(title));
    if (!handle) continue;
    const photo = /^(https?:|data:image\/)/i.test(cell('image')) ? { src: cell('image'), position: number(cell('position')) ?? 999 } : null;

    const optionLabel = ['option1', 'option2', 'option3'].map(cell).filter(v => v && v !== 'Default Title').join(' / ').slice(0, 80);
    const option = optionLabel && number(cell('price')) > 0
      ? { name: optionLabel, price: number(cell('price')), mrp: number(cell('mrp')) > number(cell('price')) ? number(cell('mrp')) : 0, soldOut: false } : null;

    // Shopify lists a product's other photos and sizes on rows below it, without a title
    let entry = byHandle.get(handle.toLowerCase());
    if (entry) {
      if (photo) entry.photos.push(photo);
      if (option && !entry.options.some(o => o.name === option.name)) entry.options.push(option);
      continue;
    }
    if (!title) continue;
    const product = { handle, title };
    for (const field of ['description', 'brand', 'category', 'tags', 'sku', 'barcode']) if (cell(field)) product[field] = cell(field);
    if (number(cell('price')) > 0) product.price = number(cell('price'));
    if (number(cell('mrp')) >= 0) product.mrp = number(cell('mrp')); // 0: no MRP
    if (number(cell('costPrice')) > 0) product.costPrice = number(cell('costPrice'));
    if (number(cell('stock')) !== undefined) product.stock = Math.trunc(number(cell('stock')));
    if (cell('policy')) product.inventoryPolicy = cell('policy').toLowerCase() === 'continue' ? 'continue' : 'deny';
    if (STATUS[cell('status').toLowerCase()]) product.status = STATUS[cell('status').toLowerCase()];
    entry = { product, photos: photo ? [photo] : [], options: option ? [option] : [], 
      optionName: ['option1', 'option2', 'option3'].filter(o => cell(o)).map(o => cell(`${o}Name`)).filter(Boolean).join(' / ') };
    byHandle.set(handle.toLowerCase(), entry);
    products.push(entry);
  }
  return {
    products: products.map(({ product: basic, photos, options, optionName }) => {
      const product = options.length > 1 ? { ...basic, options, optionName: optionName || 'Size' } : basic;
      const images = [...new Set(photos.sort((a, b) => a.position - b.position).map(p => p.src))];
      return images.length ? { ...product, images, image: images[0] } : product;
    }),
    hasStock: at.handle >= 0 && at.stock >= 0 && at.policy >= 0,
    problem: products.length ? null : 'No products were found in this file.'
  };
}

/** A product that isn't in the shop yet. Without a price or photo it can't be sold, so it starts as a draft. */
export const newProductFromCsv = (row) => ({
  description: '', brand: 'AyuMedCare', category: '', sku: '', barcode: '', mrp: 0, stock: 0, inventoryPolicy: 'deny', images: [], image: '', price: 0,
  ...row,
  status: row.price > 0 && row.images?.length ? row.status || 'Active' : 'Draft'
});
