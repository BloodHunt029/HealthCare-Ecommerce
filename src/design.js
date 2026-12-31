// Everything staff can change about how the website looks, in one list. The website reads its texts,
// pictures and choices from here, and the Online Store editor builds its forms from here, so a thing
// can't be editable in one place and fixed in the other. Plain JS: the tests use it too.
//
// A field: { key, label, type, was?, default?, hint?, options?, fields?, max? }
//   type: text | long | link | image | color | switch | select | number | collection | collections | products | list
//   was: the name this had in layouts saved before this list existed
//   default: a value, or a function of the store settings
//
// Saved in the layout document:
//   sectionsOrder, hiddenSections   the home page: section ids, in order
//   pages                           staff's own pages: [{ id, title, slug, description, sections, hidden }]
//   sectionContent[id][key]         what is in a section, wherever it is used
//   everything in SITE              directly under its key

import { findCollection, slugify } from './collections.js';
import { LEGAL_PAGES, collectionSlug, findCategoryBySlug, parsePath } from './routing.js';

const all = '/collections/all';
const returnDays = (s) => Number(s?.returnWindowDays ?? 7);

const TITLE = (title, more) => ({ key: 'title', label: 'Heading', type: 'text', max: 120, default: title, ...more });
const TEXT = (text, more) => ({ key: 'text', label: 'Text', type: 'long', max: 600, default: text, ...more });
const BUTTON = (text, link, more) => [
  { key: 'button', label: 'Button text', type: 'text', max: 40, default: text, hint: 'Leave empty for no button.', ...more },
  { key: 'link', label: 'Button opens', type: 'link', default: link }
];
const COUNT = (n) => ({ key: 'count', label: 'How many to show', type: 'select', default: n, options: [[4, '4'], [8, '8'], [12, '12']] });

export const ICONS = ['truck', 'return', 'shield', 'award', 'phone', 'heart', 'clock', 'store', 'rupee', 'star', 'chat', 'home'];
const ICON_NAMES = ['Delivery van', 'Returns', 'Shield', 'Award', 'Phone', 'Heart', 'Clock', 'Shop', 'Rupee', 'Star', 'Chat', 'House'];

export const SECTIONS = {
  hero: {
    name: 'Main banner', group: 'Banners', about: 'The large welcome area with a photo and two buttons.',
    fields: [
      TITLE('Caring for your family, right at home.', { was: 'heroTitle' }),
      TEXT('', { was: 'heroSubtitle' }),
      { key: 'button', label: 'Main button text', type: 'text', max: 40, was: 'heroCTA', default: 'Browse products', hint: 'Leave empty for no button.' },
      { key: 'link', label: 'Main button opens', type: 'link', default: all },
      { key: 'button2', label: 'Second button text', type: 'text', max: 40, default: 'Request home setup' },
      { key: 'link2', label: 'Second button opens', type: 'link', default: '/services' },
      { key: 'image', label: 'Photo', type: 'image', was: 'heroImage', hint: 'Without one, a photo of one of your hospital beds is shown.' },
      { key: 'side', label: 'Photo on the', type: 'select', default: 'right', options: [['right', 'Right'], ['left', 'Left']] }
    ]
  },
  slides: {
    name: 'Slideshow', group: 'Banners', about: 'Several large photos that take turns, each with its own text and button.',
    fields: [
      { key: 'items', label: 'Slides', type: 'list', item: 'slide', most: 6, default: [], fields: [
        { key: 'image', label: 'Photo', type: 'image' }, { key: 'title', label: 'Heading', type: 'text', max: 100 }, { key: 'text', label: 'Text', type: 'long', max: 200 }, ...BUTTON('', all)
      ] },
      { key: 'seconds', label: 'Change slide', type: 'select', default: 6, options: [[0, 'Only when clicked'], [4, 'Every 4 seconds'], [6, 'Every 6 seconds'], [9, 'Every 9 seconds']] }
    ]
  },
  banner: {
    name: 'Promotion banner', group: 'Banners', about: 'A coloured banner with a button. Shows two of your products, or your own photo.',
    fields: [
      TITLE('Medical equipment delivered to your door', { was: 'bannerTitle' }),
      TEXT('Patient cots, wheelchairs, oxygen concentrators and home-care supplies, delivered in Chennai.', { was: 'bannerSubtitle' }),
      { key: 'button', label: 'Button text', type: 'text', max: 40, was: 'bannerButton', default: 'Shop now', hint: 'Leave empty for no button.' },
      { key: 'link', label: 'Button opens', type: 'link', was: 'bannerCollection', default: all },
      { key: 'image', label: 'Photo behind the text', type: 'image', was: 'bannerImage' },
      { key: 'products', label: 'Products beside the text', type: 'products', most: 2, default: [], hint: 'Without a photo and with nothing chosen, a hospital bed and a wheelchair are shown.' }
    ]
  },
  image_banner: {
    name: 'Photo banner', group: 'Banners', about: 'A wide photo with text in the middle.',
    fields: [
      { key: 'image', label: 'Photo', type: 'image', was: 'imageBannerImage' },
      TITLE('', { was: 'imageBannerTitle' }), TEXT('', { was: 'imageBannerSubtitle' }), ...BUTTON('Shop now', all),
      { key: 'shade', label: 'Darken the photo', type: 'select', default: 60, options: [[30, 'A little'], [60, 'Normal'], [80, 'A lot']], hint: 'White text is easier to read on a darker photo.' }
    ]
  },
  collections: {
    name: 'Collections', group: 'Products', about: 'Your collections as round pictures.', manage: 'collections',
    fields: [TITLE('Shop by category'), { key: 'button', label: 'Link text', type: 'text', max: 30, default: 'View all' }]
  },
  featured: {
    name: 'Collection rows', group: 'Products', about: 'A row of products from each collection you choose.',
    fields: [
      { key: 'collections', label: 'Collections to show', type: 'collections', most: 6, default: [], hint: 'With none chosen, the first three from your home page are shown.' },
      COUNT(4), { key: 'button', label: 'Link text', type: 'text', max: 30, default: 'View all' }
    ]
  },
  products: {
    name: 'Chosen products', group: 'Products', about: 'Products you pick yourself, for example best sellers.',
    fields: [TITLE(''), { key: 'products', label: 'Products', type: 'products', most: 12, default: [] }, { key: 'button', label: 'Link text', type: 'text', max: 30, default: '' }, { key: 'link', label: 'Link opens', type: 'link', default: all }]
  },
  offers: { name: 'Offers', group: 'Products', about: 'Your biggest reductions from MRP, picked automatically.', fields: [TITLE('Offers'), COUNT(4)] },
  recent: { name: 'Recently viewed', group: 'Products', about: 'What this shopper looked at before. New visitors don’t see it.', fields: [TITLE('Recently viewed')] },
  brands: { name: 'Shop by brand', group: 'Products', about: 'The brands you stock most.', fields: [TITLE('Shop by brand')] },
  collection_with_image: {
    name: 'Collection with photo', group: 'Products', about: 'A photo beside a few products of one collection.',
    fields: [
      TITLE('', { was: 'colWithImageTitle', hint: 'Left empty, the name of the collection is shown.' }), TEXT(''),
      { key: 'collection', label: 'Collection', type: 'collection', was: 'colWithImageCategory', default: 'wheelchairs' },
      { key: 'image', label: 'Photo', type: 'image', was: 'colWithImageImage', hint: 'Without one, the collection’s picture is shown.' },
      { key: 'button', label: 'Button text', type: 'text', max: 40, default: 'See all' }
    ]
  },
  image_text: {
    name: 'Photo with text', group: 'Text and photos', about: 'A photo on one side, text and a button on the other.',
    fields: [
      { key: 'image', label: 'Photo', type: 'image' }, TITLE(''), TEXT('', { max: 2000 }), ...BUTTON('', all),
      { key: 'side', label: 'Photo on the', type: 'select', default: 'left', options: [['left', 'Left'], ['right', 'Right']] }
    ]
  },
  rich_text: {
    name: 'Text', group: 'Text and photos', about: 'A heading and as much text as you like.',
    fields: [
      TITLE('', { was: 'richTextHeading' }), TEXT('', { was: 'richTextBody', max: 8000 }), ...BUTTON('', all),
      { key: 'align', label: 'Text position', type: 'select', default: 'center', options: [['center', 'Middle'], ['left', 'Left']] }
    ]
  },
  cards: {
    name: 'Cards', group: 'Text and photos', about: 'Two to six boxes in a row, each with a photo, text and a link.',
    fields: [TITLE(''), { key: 'items', label: 'Cards', type: 'list', item: 'card', most: 12, default: [], fields: [
      { key: 'image', label: 'Photo', type: 'image' }, { key: 'title', label: 'Heading', type: 'text', max: 80 }, { key: 'text', label: 'Text', type: 'long', max: 300 },
      { key: 'button', label: 'Link text', type: 'text', max: 40 }, { key: 'link', label: 'Opens', type: 'link', default: all }
    ] }]
  },
  video: {
    name: 'YouTube video', group: 'Text and photos', about: 'One video from YouTube.',
    fields: [TITLE('Product videos and guides'), TEXT(''), { key: 'url', label: 'YouTube link', type: 'text', max: 300, was: 'promoVideoUrl', placeholder: 'https://www.youtube.com/watch?v=…' }]
  },
  logo_list: {
    name: 'Logos', group: 'Text and photos', about: 'Logos of the brands you sell.',
    fields: [TITLE('Brands we stock'), { key: 'items', label: 'Logos', type: 'list', item: 'logo', most: 16, default: [], fields: [
      { key: 'image', label: 'Logo', type: 'image', logo: true }, { key: 'title', label: 'Brand name', type: 'text', max: 60 }, { key: 'link', label: 'Opens', type: 'link', default: '' }
    ] }]
  },
  trust: {
    name: 'Promises', group: 'Trust and help', about: 'Short promises with an icon: delivery, returns, advice.',
    fields: [{ key: 'items', label: 'Promises', type: 'list', item: 'promise', most: 8,
      default: (s) => [
        { icon: 'truck', title: 'Express Delivery', text: 'Same-day shipping & setup for beds and heavy items in Chennai.' },
        { icon: 'return', title: returnDays(s) > 0 ? `${returnDays(s)}-Day Easy Returns` : 'Returns Support', text: 'Hassle-free return collection if you are not fully satisfied with your purchase.' },
        { icon: 'shield', title: 'Help Choosing', text: 'Call or WhatsApp our team for advice before you buy.' },
        { icon: 'award', title: 'GST Compliant', text: 'Submit company details at checkout to claim GST tax credits.' }
      ],
      fields: [
        { key: 'icon', label: 'Icon', type: 'select', default: 'shield', options: ICONS.map((id, i) => [id, ICON_NAMES[i]]) },
        { key: 'title', label: 'Heading', type: 'text', max: 60 }, { key: 'text', label: 'Text', type: 'long', max: 160 }
      ] }]
  },
  quotes: {
    name: 'What customers say', group: 'Trust and help', about: 'Words from your customers.',
    fields: [TITLE('What our customers say'), { key: 'items', label: 'Customers', type: 'list', item: 'customer', most: 9, default: [],
      hint: 'Only use real words from real customers, with their permission.',
      fields: [{ key: 'text', label: 'What they said', type: 'long', max: 400 }, { key: 'title', label: 'Name and place', type: 'text', max: 80 }] }]
  },
  faq: {
    name: 'Common questions', group: 'Trust and help', about: 'The first questions from your help page.', manage: 'content',
    fields: [
      { key: 'badge', label: 'Small label', type: 'text', max: 40, default: 'Help Desk & FAQs' }, TITLE('Frequently Asked Questions'), TEXT('Quick answers about delivery, setup and orders.'),
      { key: 'count', label: 'How many to show', type: 'select', default: 4, options: [[3, '3'], [4, '4'], [6, '6'], [10, '10']] }, ...BUTTON('Explore All FAQs & Help Desk', '/faq')
    ]
  },
  blog: {
    name: 'Guides', group: 'Trust and help', about: 'Your newest articles.', manage: 'content',
    fields: [TITLE('Caregiver Guides & Health Tips'), TEXT('Empowering families managing patient care and recovery at home.'), { key: 'count', label: 'How many to show', type: 'select', default: 6, options: [[3, '3'], [6, '6'], [9, '9']] }]
  },
  cta: {
    name: 'Call us', group: 'Trust and help', about: 'A coloured band asking shoppers to call.',
    fields: [
      TITLE('Need Consultation Choosing Equipment?'),
      TEXT('Unsure if a manual or electric hospital bed is right? Speak to our home care advisor. We will assess physical requirements and suggest correct options.'),
      { key: 'button', label: 'Main button text', type: 'text', max: 40, default: 'Call Support Advisor' },
      { key: 'link', label: 'Main button opens', type: 'link', default: 'call' },
      { key: 'button2', label: 'Second button text', type: 'text', max: 40, default: 'Request Home Visit' },
      { key: 'link2', label: 'Second button opens', type: 'link', default: '/services' }
    ]
  },
  contact: {
    name: 'Contact details', group: 'Trust and help', about: 'Your address, phone, email and opening hours, with a map link.',
    fields: [
      TITLE('Visit or call us'), TEXT(''),
      { key: 'hours', label: 'Opening hours', type: 'long', max: 300, placeholder: 'Monday to Saturday: 9 am to 8 pm' },
      { key: 'map', label: 'Google Maps link', type: 'text', max: 500, placeholder: 'https://maps.app.goo.gl/…', hint: 'Address, phone and email come from the footer settings.' }
    ]
  }
};

/** Every section also has these. */
export const SECTION_LOOK = [
  { key: 'background', label: 'Background colour', type: 'color', default: '', hint: 'Empty: the usual colour. Text turns white on dark colours.' },
  { key: 'space', label: 'Space above and below', type: 'select', default: '', options: [['', 'Normal'], ['none', 'None'], ['small', 'Small'], ['large', 'Large']] }
];

export const COLORS = [['teal', 'Teal', '#1b7e74'], ['emerald', 'Green', '#1b9859'], ['blue', 'Blue', '#1366ec'], ['purple', 'Purple', '#7528e1'], ['crimson', 'Red', '#db143c'], ['amber', 'Amber', '#dc8b09'], ['dark', 'Dark page', '#0f172a']];
export const FONTS = [
  ['', 'Plus Jakarta Sans (usual)'], ['Inter', 'Inter'], ['Poppins', 'Poppins'], ['Nunito Sans', 'Nunito Sans'], ['Open Sans', 'Open Sans'], ['Lato', 'Lato'], ['Roboto', 'Roboto'],
  ['Noto Sans Tamil', 'Noto Sans (with Tamil)'], ['Merriweather', 'Merriweather (classic)']
];
const show = (key, label, def = true) => ({ key, label, type: 'switch', default: def });

/** Settings that aren't part of one section. `area` is what is clicked in the preview, `page` where it can be seen. */
export const SITE = {
  theme: {
    name: 'Colours and style',
    fields: [
      { key: 'themeColors', label: 'Main colour', type: 'swatches', default: 'teal', options: COLORS },
      { key: 'themeColor', label: 'Or your own main colour', type: 'color', default: '', hint: 'Made a little darker if white text would be hard to read on it.' },
      { key: 'accentColor', label: 'Second colour (banner button, cart number)', type: 'color', default: '' },
      { key: 'fontName', label: 'Letters', type: 'select', default: '', options: FONTS },
      { key: 'corners', label: 'Corners', type: 'select', default: '', options: [['', 'Rounded'], ['square', 'Square'], ['round', 'Very rounded']] },
      { key: 'productListColor', label: 'Product card colour', type: 'select', default: 'white', options: [['white', 'White'], ['slate', 'Soft grey'], ['mint', 'Mint'], ['ice', 'Ice blue'], ['cream', 'Cream'], ['dark', 'Dark']] }
    ]
  },
  announcement: {
    name: 'Bar at the top', hide: 'announcementBar',
    fields: [
      { key: 'announcementBar', label: 'Text', type: 'text', max: 160, default: '' },
      { key: 'announcementLink', label: 'Opens when clicked', type: 'link', default: '' },
      { key: 'announcementColor', label: 'Colour', type: 'color', default: '' }
    ]
  },
  header: {
    name: 'Logo and header',
    fields: [
      { key: 'logoText', label: 'Shop name in the header', type: 'text', max: 40, default: (s) => s?.storeName || 'AyuMedCare' },
      { key: 'logoImage', label: 'Logo picture', type: 'image', logo: true, hint: 'Shown instead of the name. A PNG with a clear background looks best.' },
      { key: 'logoHeight', label: 'Logo size', type: 'select', default: 44, options: [[32, 'Small'], [44, 'Normal'], [60, 'Large']] },
      show('showCallButton', 'Show the phone number')
    ]
  },
  menu: {
    name: 'Menu', hide: 'navigation_menu',
    fields: [{ key: 'navigationTabs', label: 'Menu links', type: 'menu', default: [] }, show('showShopMenu', 'Show the “Shop” button with all collections')]
  },
  catalog: {
    name: 'Product lists', page: 'catalog',
    fields: [
      { key: 'catalogTitle', label: 'Heading of the full list', type: 'text', max: 80, default: 'All products' },
      { key: 'catalogText', label: 'Text under it', type: 'long', max: 300, default: 'Medical equipment and daily care products for home. Choose a collection to narrow the list.' },
      { key: 'productsPerPage', label: 'Products on one page', type: 'select', default: 20, options: [[12, '12'], [20, '20'], [24, '24'], [40, '40'], [60, '60']] },
      show('showQuickView', 'Quick view button on products'), show('showCompare', 'Compare button on products')
    ]
  },
  product: {
    name: 'Product page', page: 'product',
    fields: [
      show('pdpHighlights', 'Key facts under the price'), show('pdpPincode', 'Delivery check by pincode'), show('pdpWhatsapp', 'Ask on WhatsApp button'), show('pdpShare', 'Share links'),
      { key: 'pdpNote', label: 'Extra text under the buttons', type: 'long', max: 600, default: '', hint: 'Shown on every product, for example how installation works.' },
      show('pdpTogether', 'Matching products'), { key: 'pdpTogetherTitle', label: 'Heading for matching products', type: 'text', max: 80, default: 'Goes well with this' },
      show('pdpSimilar', 'Similar products'), { key: 'pdpSimilarTitle', label: 'Heading for similar products', type: 'text', max: 80, default: 'Similar products' },
      show('pdpRecent', 'Recently viewed products')
    ]
  },
  services: {
    name: 'Care services page', page: 'services',
    fields: [
      { key: 'servicesTitle', label: 'Heading', type: 'text', max: 100, default: 'Care services at home' },
      { key: 'servicesText', label: 'Text', type: 'long', max: 400, default: 'For homes in Chennai. Choose a service and we\'ll call you to arrange it.' }
    ]
  },
  help: {
    name: 'Help page', page: 'faq', manage: 'content',
    fields: [
      { key: 'helpTitle', label: 'Heading', type: 'text', max: 100, default: 'How can we help?' },
      show('helpLinks', 'Quick links under the search'),
      { key: 'helpQuestionsTitle', label: 'Heading for questions', type: 'text', max: 80, default: 'Common questions' },
      { key: 'helpGuidesTitle', label: 'Heading for guides', type: 'text', max: 80, default: 'Guides' }
    ]
  },
  footer: {
    name: 'Footer', hide: 'footer',
    fields: [
      { key: 'footerText', label: 'About the shop', type: 'long', max: 400, default: (s) => s?.slogan || '' },
      { key: 'footerSupportTitle', label: 'Heading above the links', type: 'text', max: 60, default: 'Support Hub' },
      { key: 'footerLinks', label: 'Links', type: 'list', item: 'link', most: 16, default: () => [
        { title: 'Track Your Order', link: '/track' }, { title: 'FAQ Helpdesk', link: '/blog' }, { title: 'Request Home Setup', link: '/services' },
        ...Object.entries(LEGAL_PAGES).map(([key, title]) => ({ title, link: `/pages/${key}` }))
      ], fields: [{ key: 'title', label: 'Text', type: 'text', max: 60 }, { key: 'link', label: 'Opens', type: 'link', default: all }], hint: 'Keep the four policy pages: online shops must show them.' },
      { key: 'footerContactTitle', label: 'Heading above the contact details', type: 'text', max: 60, default: 'Contact Info' },
      { key: 'footerContactAddress', label: 'Address', type: 'long', max: 300, default: (s) => [s?.storeName, s?.addressLine1, s?.addressLine2, s?.city, [s?.state, s?.pincode].filter(Boolean).join(' ')].filter(Boolean).join(', ') },
      { key: 'footerContactPhone', label: 'Phone', type: 'text', max: 30, default: (s) => s?.storePhone || '' },
      { key: 'footerContactEmail', label: 'Email', type: 'text', max: 100, default: (s) => s?.storeEmail || '' },
      { key: 'socialLinks', label: 'Social media', type: 'list', item: 'page', most: 6, default: [], fields: [
        { key: 'title', label: 'Name', type: 'text', max: 30, placeholder: 'Instagram' }, { key: 'link', label: 'Web address', type: 'text', max: 300, placeholder: 'https://instagram.com/yourshop' }
      ] },
      { key: 'footerCopyrightText', label: 'Last line', type: 'text', max: 200, default: (s) => `© ${s?.storeName || 'AyuMedCare'}. All rights reserved.` },
      { key: 'footerColor', label: 'Background colour', type: 'color', default: '' }
    ]
  },
  search: {
    name: 'Google and sharing',
    fields: [
      { key: 'siteTitle', label: 'Title in Google', type: 'text', max: 70, default: '', hint: 'About 60 letters. Left empty, your main banner’s heading and shop name are used.' },
      { key: 'siteDescription', label: 'Text in Google', type: 'long', max: 170, default: '', hint: 'About 150 letters saying what you sell and where.' },
      { key: 'shareImage', label: 'Web address of the picture shown when the site is shared', type: 'text', max: 500, default: '', placeholder: 'https://…', hint: 'WhatsApp and Facebook need a web address here, not an uploaded photo.' },
      { key: 'siteIcon', label: 'Small picture in the browser tab', type: 'image', logo: true }
    ]
  },
  visitors: {
    name: 'Visitor counts',
    fields: [{ key: 'visitorsId', label: 'Google Analytics ID', type: 'text', max: 20, default: '', placeholder: 'G-XXXXXXXXXX',
      hint: 'Shows where shoppers come from, what they look at and where they leave. Create a free account at analytics.google.com, add a “Web” data stream for this website and copy its ID, which starts with G-. In that stream’s “Enhanced measurement”, open “Page views” and switch off “Page changes based on browser history events”, or pages are counted twice. Each visitor is asked first. Leave it empty to count nobody.' }]
  },
  extras: { name: 'Help button', fields: [show('showHelpButton', 'Show the floating “Need help?” button')] }
};

// ---------- Reading ----------

const BY_KEY = Object.fromEntries(Object.values(SITE).flatMap(g => g.fields).map(f => [f.key, f]));
const fallback = (field, settings) => (typeof field.default === 'function' ? field.default(settings) : field.default ?? '');

/** One site-wide setting: what staff saved, or the usual one. */
export function siteValue(layout, key, settings) {
  const saved = layout?.[key];
  const field = BY_KEY[key];
  if (saved === undefined || saved === null) return fallback(field, settings);
  // These were saved as empty by older versions of the editor when nobody had filled them in
  return saved === '' && typeof field.default === 'function' ? fallback(field, settings) : saved;
}

const OLD_TYPES = { slideshow: 'banner', confidence_banner: 'banner', featured_collection: 'featured' };
/** The type of a section id: "rich_text--k3f9" is a rich_text. Null for one this version doesn't know. */
export function sectionType(id) {
  const type = String(id || '').split('--')[0];
  const known = OLD_TYPES[type] || type;
  return Object.hasOwn(SECTIONS, known) ? known : null;
}
export const newId = (type, taken = []) => {
  for (;;) {
    const id = `${type}--${Math.random().toString(36).slice(2, 7)}`;
    if (!taken.includes(id)) return id;
  }
};

/** What is in one section, with the usual texts where staff haven't written their own. */
export function sectionValues(layout, id, settings) {
  const type = sectionType(id);
  if (!type) return {};
  const own = layout?.sectionContent?.[id] || {};
  return Object.fromEntries([...SECTIONS[type].fields, ...SECTION_LOOK].map(f => {
    if (own[f.key] !== undefined && own[f.key] !== null) return [f.key, own[f.key]];
    const old = f.was && !String(id).includes('--') ? layout?.[f.was] : null;
    if (old) return [f.key, f.type === 'link' ? pathOf(old, layout) : f.type === 'collection' ? collectionSlug(old, layout) : old];
    if (type === 'logo_list' && f.key === 'items' && layout?.logoList?.length) return [f.key, layout.logoList.map(image => ({ image, title: '', link: '' }))];
    return [f.key, fallback(f, settings)];
  }));
}

/** The layout fields to save after changing one thing in a section. */
export const changeSection = (layout, id, key, value) => ({
  sectionContent: { ...layout?.sectionContent, [id]: { ...layout?.sectionContent?.[id], [key]: value } }
});

/** A section's collection, whatever it was called when it was chosen. */
export const chosenCollection = (layout, slug) => {
  const name = findCategoryBySlug(slug, [], layout) || slug;
  return findCollection(name, layout);
};

// ---------- Links ----------

const PAGE_PATHS = { home: '/', services: '/services', blog: '/blog', faq: '/faq', userPortal: '/account', track: '/track' };
/** Where an older menu entry or button leads: it named a page or a collection instead of holding a link. */
export function pathOf(name, layout) {
  if (!name || name === 'All') return all;
  if (Object.hasOwn(PAGE_PATHS, name)) return PAGE_PATHS[name];
  return `/collections/${encodeURIComponent(collectionSlug(name, layout))}`;
}

/** Where a menu entry leads. */
export function tabPath(tab, layout) {
  if (tab.link) return tab.link;
  if (tab.collection && tab.collection !== tab.id) return pathOf(tab.collection, layout);
  if (Object.hasOwn(PAGE_PATHS, tab.id)) return PAGE_PATHS[tab.id];
  const named = findCollection(tab.label, layout);
  return named ? pathOf(named.name, layout) : all;
}

/** A link that is safe to put on the page: a path on this site, or a web, mail or phone address. Otherwise ''. */
export function safeLink(link, settings) {
  const text = String(link || '').trim();
  if (text === 'call') return `tel:${String(settings?.storePhone || '').replace(/[^\d+]/g, '')}`;
  if (text === 'whatsapp') return `https://wa.me/${String(settings?.whatsappPhone || settings?.storePhone || '').replace(/\D/g, '')}`;
  if (/^\/(?![/\\])/.test(text)) return text;
  if (/^(https?:\/\/|mailto:|tel:)[^\s]+$/i.test(text)) return text;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(text)) return `https://${text}`; // typed without https://
  return '';
}
export const isInternal = (href) => /^\/(?![/\\])/.test(href);

/** Is `path` the page being shown? Compares pages, not letters, so old addresses count too. */
export function isCurrent(path, now, layout) {
  if (!isInternal(path)) return false;
  const to = parsePath(path);
  if (to.tab !== now.tab && !(['blog', 'faq'].includes(to.tab) && ['blog', 'faq'].includes(now.tab))) return false;
  if (to.tab === 'catalog') return !to.productSlug && (to.collectionSlug ? findCategoryBySlug(to.collectionSlug, [], layout) : 'All') === (findCollection(now.category, layout)?.name || now.category || 'All');
  if (to.tab === 'page') return to.pageSlug === now.pageSlug;
  if (to.tab === 'legal') return to.legalPage === now.legalPage;
  return true;
}

// ---------- Staff's own pages ----------

export const sitePages = (layout) => (Array.isArray(layout?.pages) ? layout.pages : []).filter(p => p?.id && p.slug);
export const findPage = (layout, slug) => sitePages(layout).find(p => p.slug === String(slug || '').toLowerCase());

/** Why a page can't be saved like this, or null. */
export function pageProblem(page, others) {
  if (!String(page.title || '').trim()) return 'Enter a name for the page.';
  if (!page.slug || page.slug !== slugify(page.slug)) return 'The web address can only have small letters, numbers and dashes.';
  if (Object.hasOwn(LEGAL_PAGES, page.slug)) return `"${page.slug}" is the address of one of your policy pages.`;
  if (others.some(p => p.id !== page.id && p.slug === page.slug)) return `Another page already uses the address "${page.slug}".`;
  return null;
}

/** An address for a new page that no other page has. */
export function freeSlug(title, pages) {
  const base = slugify(title) || 'page';
  const taken = [...Object.keys(LEGAL_PAGES), ...pages.map(p => p.slug)];
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!taken.includes(slug)) return slug;
  }
}

// ---------- Colours ----------

export const isColor = (hex) => /^#[0-9a-f]{6}$/i.test(String(hex || ''));
const channels = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
export function luminance(hex) {
  const [r, g, b] = channels(hex).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrastWithWhite = (hex) => 1.05 / (luminance(hex) + 0.05);
export const isDark = (hex) => isColor(hex) && contrastWithWhite(hex) >= 4;

export function toHsl(hex) {
  const [r, g, b] = channels(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round((d && d / (1 - Math.abs(2 * l - 1))) * 100), Math.round(l * 100)];
}
const fromHsl = (h, s, l) => {
  const f = (n) => { const k = (n + h / 30) % 12; return l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return `#${[0, 8, 4].map(n => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')}`;
};
/** The same colour, darkened until white text on it can be read. */
export function readable(hex, contrast = 4.5) {
  let [h, s, l] = toHsl(hex);
  while (l > 0 && contrastWithWhite(fromHsl(h, s, l)) < contrast) l -= 1;
  return [h, s, l];
}

const CORNERS = { square: ['0px', '2px', '3px', '4px', '6px'], round: ['8px', '14px', '20px', '26px', '34px'] };
/** The class and CSS variables that give the website its colours, letters and corners. */
export function themeOf(layout) {
  const style = {};
  if (isColor(layout?.themeColor)) {
    const [h, s, l] = readable(layout.themeColor);
    Object.assign(style, { '--primary-h': h, '--primary-s': `${s}%`, '--primary-l': `${l}%`, '--primary': `${h} ${s}% ${l}%`, '--secondary': `${h} ${Math.min(s, 70)}% 96%` });
  }
  if (isColor(layout?.accentColor)) {
    const [h, s, l] = readable(layout.accentColor, 3);
    style['--accent'] = `${h} ${s}% ${l}%`;
  }
  if (FONTS.some(([id]) => id && id === layout?.fontName)) {
    style['--font-sans'] = `'${layout.fontName}', system-ui, sans-serif`;
    style.fontFamily = 'var(--font-sans)';
  }
  if (CORNERS[layout?.corners]) ['xs', 'sm', 'md', 'lg', 'xl'].forEach((size, i) => { style[`--radius-${size}`] = CORNERS[layout.corners][i]; });
  return { className: `theme-${layout?.themeColors || 'teal'} product-list-${layout?.productListColor || 'white'}`, style };
}
export const fontHref = (name) => (FONTS.some(([id]) => id && id === name)
  ? `https://fonts.googleapis.com/css2?family=${name.replaceAll(' ', '+')}:wght@400;600;700;800&display=swap` : null);

// ---------- Size ----------

// One database document holds the whole design, photos included, and can be 1 MB at most
export const DESIGN_LIMIT = 950000;
export const designSize = (layout) => new TextEncoder().encode(JSON.stringify(layout)).length;
