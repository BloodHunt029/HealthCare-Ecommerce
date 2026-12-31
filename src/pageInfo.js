// What Google, WhatsApp and Facebook are told about each page: title, text, picture and address.
// Used in the browser (SEOManager.jsx) and when the site is built (scripts/generate-sitemap.js),
// because WhatsApp and Facebook only read the page as it is first sent. Plain JS, no React.

import { canBackorder, isRental, maxQuantity, priceRange } from './cart.js';
import { imageUrl, productsInCollection } from './catalog.js';
import { collectionLabel, collectionPicture, findCollection, storeCollections } from './collections.js';
import { findPage, sectionValues, siteValue } from './design.js';
import { LEGAL_PAGES, collectionSlug, productSlug } from './routing.js';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', deg: '°', times: '×', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', bull: '•', hellip: '…' };
/** A product description without its formatting, cut at a word. */
export function plainText(html, max = Infinity) {
  const text = String(html || '')
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(li|p|div|h\d|td|th|tr)>|<br\s*\/?>/gi, ' · ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x?[\da-f]+|\w+);/gi, (whole, code) => {
      if (code[0] !== '#') return ENTITIES[code.toLowerCase()] ?? whole;
      const n = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1));
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
    })
    .replace(/\s+/g, ' ')
    .replace(/([:.,;!?])? ?(· ?)+/g, (_, mark) => (mark ? `${mark} ` : ' · '))
    .replace(/^[\s·]+|[\s·]+$/g, '');
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > max / 2 ? cut.lastIndexOf(' ') : undefined).replace(/[\s·,;:–-]+$/, '')}…`;
}

const rupees = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const web = (url) => (/^https:\/\//.test(String(url || '')) ? url : '');
const isBarcode = (code) => /^(\d{8}|\d{12,14})$/.test(String(code || ''));

function productInfo(p, { layout, settings, site, siteName }) {
  const canonical = `${site}/products/${encodeURIComponent(productSlug(p))}`;
  const { from, varies } = priceRange(p);
  const description = plainText(p.seo?.description, 160) || plainText(p.description, 160) || `Buy ${p.title} online from ${siteName}.`;
  const currency = settings?.currencyCode || 'INR';
  const pictures = [...new Set([p.image, ...(p.images || [])])].filter(web).slice(0, 6);
  const availability = `https://schema.org/${maxQuantity(p) <= 0 ? 'OutOfStock' : canBackorder(p) && p.stock <= 0 ? 'BackOrder' : 'InStock'}`;
  const offer = { url: canonical, priceCurrency: currency, availability, itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: siteName } };
  const collection = storeCollections(layout).find(c => productsInCollection([p], c.name, layout).length);
  const crumbs = [['Home', `${site}/`], collection && [collection.name, `${site}/collections/${encodeURIComponent(collection.slug)}`], [p.title, canonical]].filter(Boolean);
  return {
    title: p.seo?.title || `${p.title} | ${siteName}`,
    description,
    // The price first: chats show only the first line or two
    shareTitle: p.title,
    shareText: from > 0 && !isRental(p) ? `${varies ? 'From ' : ''}${rupees(from)} · ${description}` : description,
    image: web(imageUrl(pictures[0], 800)),
    type: 'product',
    canonical,
    extra: from > 0 && !isRental(p) ? { 'product:price:amount': String(from), 'product:price:currency': currency } : {},
    schemas: [
      {
        '@context': 'https://schema.org', '@type': 'Product', name: p.title, image: pictures.length ? pictures : undefined, description: plainText(p.description, 1000) || description,
        sku: p.sku || undefined, gtin: isBarcode(p.barcode) ? String(p.barcode) : undefined, brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined,
        // Things only for rent have no selling price
        offers: from > 0 && !isRental(p) ? (varies
          ? { '@type': 'AggregateOffer', lowPrice: from, highPrice: Math.max(...p.options.map(o => Number(o.price))), offerCount: p.options.length, ...offer }
          : { '@type': 'Offer', price: from, ...offer }) : undefined
      },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })) }
    ]
  };
}

/** `route`: { tab, product?, category?, legalPage?, pageSlug?, path? }. `site`: https address without a slash at the end. */
export function pageInfo(route, { products = [], layout, settings, site }) {
  const siteName = settings?.storeName || layout?.logoText || 'AyuMedCare';
  const hero = sectionValues(layout, 'hero', settings);
  const beds = storeCollections(layout)[0];
  const picture = web(siteValue(layout, 'shareImage')) || web(hero.image) || (beds && web(collectionPicture(beds, productsInCollection(products, beds.name, layout)))) || '';
  const info = {
    title: `${siteName} - Home Care & Medical Equipment`,
    description: `Shop medical equipment, hospital beds, wheelchairs, and clinical monitors online at ${siteName}.`,
    image: imageUrl(picture, 1200), type: 'website', canonical: `${site}${route.path || '/'}`, extra: {}, schemas: [], noIndex: false
  };
  const set = (path, title, description) => Object.assign(info, { canonical: `${site}${path}`, title: `${title} | ${siteName}` }, description && { description });

  switch (route.tab) {
    case 'catalog': {
      if (route.product) { Object.assign(info, productInfo(route.product, { layout, settings, site, siteName })); break; }
      const collection = route.category && route.category !== 'All' ? findCollection(route.category, layout) : null;
      const items = productsInCollection(products, route.category || 'All', layout);
      if (route.category && route.category !== 'All') {
        const name = collectionLabel(route.category, layout);
        set(`/collections/${encodeURIComponent(collectionSlug(route.category, layout))}`, name, plainText(collection?.metaDescription || collection?.description, 160) || `Browse ${name} and other home-care products at ${siteName}.`);
        if (collection?.metaTitle) info.title = collection.metaTitle;
        const own = collection && web(collectionPicture(collection, items));
        if (own) info.image = imageUrl(own, 800);
      } else set('/collections/all', 'Full Catalog & Medical Equipment', `Browse hospital beds, wheelchairs, patient monitors, oxygen concentrators, and clinical consumables at ${siteName}.`);
      info.schemas.push({
        '@context': 'https://schema.org', '@type': 'CollectionPage', name: info.title, description: info.description, url: info.canonical,
        mainEntity: { '@type': 'ItemList', numberOfItems: items.length, itemListElement: items.slice(0, 30).map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.title, url: `${site}/products/${encodeURIComponent(productSlug(p))}` })) }
      });
      break;
    }
    case 'services': set('/services', 'Care Services at Home in Chennai', `Home safety assessments, medical equipment setup and help finding a caregiver in Chennai, from ${siteName}.`); break;
    case 'blog': // the same page
    case 'faq': set('/faq', 'Help & FAQs', `Answers to common questions about orders, delivery, returns and equipment, and guides for caregivers, from ${siteName}.`); break;
    case 'track': set('/track', 'Track Your Order', `Check the delivery status of your ${siteName} order.`); break;
    case 'checkout': set('/checkout', 'Checkout'); break;
    case 'userPortal': set('/account', 'My Account & Orders', `Manage your ${siteName} account and orders.`); break;
    case 'legal': set(`/pages/${route.legalPage || ''}`, LEGAL_PAGES[route.legalPage] || 'Policies', `${LEGAL_PAGES[route.legalPage] || 'Store policies'} for ${siteName}.`); break;
    case 'page': {
      const page = findPage(layout, route.pageSlug);
      set(`/pages/${encodeURIComponent(route.pageSlug)}`, page && !page.hidden ? page.title : 'Page not found', page?.description || `${page?.title || 'Page'} at ${siteName}.`);
      info.noIndex = page?.hidden ?? true;
      break;
    }
    case 'notfound': info.title = `Page not found | ${siteName}`; break;
    default:
      info.title = siteValue(layout, 'siteTitle') || (hero.title ? `${hero.title} - ${siteName}` : `${siteName} - ${settings?.slogan || 'Caring for your family'}`);
      info.description = siteValue(layout, 'siteDescription') || hero.text || info.description;
      info.canonical = `${site}/`;
  }
  if (['userPortal', 'checkout', 'track', 'notfound'].includes(route.tab)) info.noIndex = true;

  const s = settings || {};
  info.schemas.push({
    '@context': 'https://schema.org', '@type': 'MedicalBusiness', name: siteName, url: `${site}/`, image: picture || undefined, telephone: s.storePhone || undefined, email: s.storeEmail || undefined, priceRange: '₹₹',
    address: { '@type': 'PostalAddress', streetAddress: [s.addressLine1, s.addressLine2].filter(Boolean).join(' ') || undefined, addressLocality: s.city || 'Chennai', addressRegion: s.state || 'Tamil Nadu', postalCode: s.pincode || undefined, addressCountry: 'IN' }
  });
  return info;
}

/** The <meta> entries of a page: [attribute, name, content]. */
export const metaTags = (info) => [
  ['name', 'description', info.description],
  ['name', 'robots', info.noIndex ? 'noindex, follow' : 'index, follow, max-image-preview:large'],
  ['property', 'og:title', info.shareTitle || info.title],
  ['property', 'og:description', info.shareText || info.description],
  ['property', 'og:image', info.image],
  ['property', 'og:url', info.canonical],
  ['property', 'og:type', info.type],
  ['name', 'twitter:card', 'summary_large_image'],
  ['property', 'product:price:amount', info.extra['product:price:amount']],
  ['property', 'product:price:currency', info.extra['product:price:currency']]
];

const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const schemaText = (info) => JSON.stringify(info.schemas).replace(/</g, '\\u003c');

/** index.html with one page's details written into it. `data-site` tells the browser which address the site was built for. */
export function htmlFor(template, info, site) {
  const head = [
    `<title>${escape(info.title)}</title>`,
    ...metaTags(info).filter(([, , content]) => content).map(([attribute, name, content]) => `<meta ${attribute}="${name}" content="${escape(content)}" />`),
    info.canonical && `<link rel="canonical" href="${escape(info.canonical)}" />`,
    `<script id="json-ld-schema" type="application/ld+json">${schemaText(info)}</script>`
  ].filter(Boolean).join('\n    ');
  return template
    .replace(/<html\b([^>]*)>/, (_, rest) => `<html${rest} data-site="${escape(site)}">`)
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, () => head);
}
