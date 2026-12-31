import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlFor, pageInfo, plainText } from '../../src/pageInfo.js';
import { isTrackingId, reportedAddress, reportedItems, reportedSearch } from '../../src/tracking.js';

const site = 'https://shop.example';
const settings = { storeName: 'Shop' };
const chair = { id: '1', handle: 'chair', title: 'Chair "XL" <b>', price: 5000, stock: 3, status: 'Active', category: 'Wheelchairs', brand: 'Karma', image: 'https://cdn.shopify.com/a.jpg', images: ['https://cdn.shopify.com/a.jpg'], description: '<h3>About</h3><ul><li>Seat: 46&nbsp;cm</li><li>Strong &amp; light</li></ul>' };
const facts = { products: [chair], layout: {}, settings, site };
const product = (more) => pageInfo({ tab: 'catalog', product: { ...chair, ...more } }, facts);

test('a description is given without its formatting', () => {
  assert.equal(plainText(chair.description), 'About · Seat: 46 cm · Strong & light');
  assert.equal(plainText('one two three four', 12), 'one two…');
  assert.equal(plainText('<style>p{}</style>Hi &#8377;5'), 'Hi ₹5');
  assert.equal(plainText(null), '');
});

test('a shared product shows its own name, price and picture', () => {
  const info = product();
  assert.equal(info.shareText.startsWith('₹5,000 · About'), true);
  assert.equal(info.image, 'https://cdn.shopify.com/a.jpg?width=800');
  assert.equal(info.canonical, `${site}/products/chair`);
  assert.equal(info.schemas[0].offers.availability, 'https://schema.org/InStock');
  assert.equal(product({ stock: 0 }).schemas[0].offers.availability, 'https://schema.org/OutOfStock');
  assert.equal(product({ stock: 0, inventoryPolicy: 'continue' }).schemas[0].offers.availability, 'https://schema.org/BackOrder');
});

test('sizes with different prices, rentals and unusual barcodes', () => {
  const sizes = product({ options: [{ name: 'S', price: 400 }, { name: 'L', price: 900 }] });
  assert.match(sizes.shareText, /^From ₹400/);
  assert.deepEqual([sizes.schemas[0].offers.lowPrice, sizes.schemas[0].offers.highPrice], [400, 900]);
  assert.match(product({ isRentable: true }).shareText, /^₹5,000/); // can also be rented, but is sold
  const rent = product({ title: 'Chair for rent' });
  assert.equal(rent.schemas[0].offers, undefined);
  assert.doesNotMatch(rent.shareText, /₹/);
  assert.equal(product({ barcode: 'ABC' }).schemas[0].gtin, undefined);
  assert.equal(product({ barcode: '8901234567890' }).schemas[0].gtin, '8901234567890');
});

test('private and unknown pages stay out of search results', () => {
  for (const tab of ['checkout', 'track', 'userPortal', 'notfound']) assert.equal(pageInfo({ tab }, facts).noIndex, true, tab);
  assert.equal(pageInfo({ tab: 'home' }, facts).noIndex, false);
  assert.equal(pageInfo({ tab: 'page', pageSlug: 'gone' }, facts).noIndex, true);
  const layout = { pages: [{ id: 'a', title: 'About us', slug: 'about-us' }] };
  assert.equal(pageInfo({ tab: 'page', pageSlug: 'about-us' }, { ...facts, layout }).title, 'About us | Shop');
});

test('text written into the page cannot break it', () => {
  const html = htmlFor('<html lang="en"><head><meta name="description" content="x" /><title>x</title></head></html>', product({ description: '</script><script>alert(1)</script>$& fine' }), site);
  assert.equal((html.match(/<script/g) || []).length, 1);
  assert.equal((html.match(/name="description"/g) || []).length, 1);
  assert.match(html, /<title>Chair &quot;XL&quot; &lt;b&gt; \| Shop<\/title>/);
  assert.match(html, /data-site="https:\/\/shop\.example"/);
  JSON.parse(html.match(/ld\+json">(.*?)<\/script>/)[1]);
});

test('visitor counts never include order numbers, phone numbers or email addresses', () => {
  assert.equal(reportedAddress(site, '/track/ORD-12345'), `${site}/track`);
  assert.equal(reportedAddress(site, '/products/chair', '?utm_source=whatsapp&phone=9876543210'), `${site}/products/chair?utm_source=whatsapp`);
  assert.equal(reportedSearch('Wheelchair 98765 43210 me@mail.com'), 'wheelchair');
  assert.equal(reportedSearch('bed 6 inch'), 'bed 6 inch');
  assert.deepEqual(reportedItems([{ id: 1, title: 'A', price: '20', qty: 2, name: 'B', phone: '1' }]), [{ item_id: '1', item_name: 'A', price: 20, quantity: 2 }]);
  assert.equal(isTrackingId('G-AB12CD34EF'), true);
  for (const bad of ['', 'UA-12345-1', "G-1');alert(1)", 'g-ab12cd34ef']) assert.equal(isTrackingId(bad), false, bad);
});
