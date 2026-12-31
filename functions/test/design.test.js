import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SECTIONS, SITE, changeSection, contrastWithWhite, freeSlug, isCurrent, isDark, newId, pageProblem, pathOf, readable, safeLink, sectionType, sectionValues, siteValue, tabPath, themeOf
} from '../../src/design.js';
import { parsePath, pathFor } from '../../src/routing.js';

const settings = { storeName: 'Shop', storePhone: '+91 90000 00000', returnWindowDays: 5 };

test('texts saved before the editor was rebuilt are still shown', () => {
  const layout = { heroTitle: 'Old heading', heroCTA: 'Go', bannerCollection: 'All' };
  assert.equal(sectionValues(layout, 'hero', settings).title, 'Old heading');
  assert.equal(sectionValues(layout, 'hero', settings).button, 'Go');
  assert.equal(sectionValues(layout, 'banner', settings).link, '/collections/all');
  assert.equal(sectionValues(layout, 'slideshow', settings).button, 'Shop now');
});

test('a changed text wins, may be empty, and leaves other sections alone', () => {
  const before = { heroTitle: 'Old heading', sectionContent: { faq: { title: 'Q' } } };
  const layout = { ...before, ...changeSection(before, 'hero', 'title', '') };
  assert.equal(sectionValues(layout, 'hero', settings).title, '');
  assert.equal(sectionValues(layout, 'faq', settings).title, 'Q');
  assert.equal(before.sectionContent.hero, undefined);
});

test('the same section can be used twice', () => {
  const id = newId('rich_text');
  assert.equal(sectionType(id), 'rich_text');
  // the second one doesn't repeat what the first was saved with
  assert.equal(sectionValues({ richTextHeading: 'First' }, 'rich_text').title, 'First');
  assert.equal(sectionValues({ richTextHeading: 'First' }, id).title, '');
  assert.equal(sectionType('something_else'), null);
  assert.equal(sectionType('constructor'), null);
});

test('every field has a label, a known type and a usable default', () => {
  const types = ['text', 'long', 'link', 'image', 'color', 'switch', 'select', 'swatches', 'menu', 'collection', 'collections', 'products', 'list'];
  const look = (f, where) => {
    assert.ok(f.label && types.includes(f.type), `${where}.${f.key}`);
    if (f.type === 'select') assert.ok(f.options.some(([v]) => v === f.default), `${where}.${f.key} default`);
    if (f.type === 'list') f.fields.forEach(x => look(x, `${where}.${f.key}`));
  };
  for (const [id, group] of Object.entries({ ...SECTIONS, ...SITE })) group.fields.forEach(f => look(f, id));
  const keys = Object.values(SITE).flatMap(g => g.fields.map(f => f.key));
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(sectionValues({}, 'trust', settings).items[1].title, '5-Day Easy Returns');
});

test('a switch that is off stays off, and an empty shop name is filled in', () => {
  assert.equal(siteValue({}, 'showCompare', settings), true);
  assert.equal(siteValue({ showCompare: false }, 'showCompare', settings), false);
  assert.equal(siteValue({ logoText: '' }, 'logoText', settings), 'Shop');
  assert.equal(siteValue({ catalogText: '' }, 'catalogText', settings), '');
});

test('links: only addresses that are safe to open', () => {
  assert.equal(safeLink('call', settings), 'tel:+919000000000');
  assert.equal(safeLink('whatsapp', settings), 'https://wa.me/919000000000');
  assert.equal(safeLink('/services', settings), '/services');
  assert.equal(safeLink('example.com/a', settings), 'https://example.com/a');
  for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', '//evil.example', '/\\evil.example', 'some words', '']) assert.equal(safeLink(bad, settings), '', bad);
});

test('older menu entries still lead to the same page', () => {
  assert.equal(tabPath({ id: 'home', label: 'Home' }, {}), '/');
  assert.equal(tabPath({ id: 'faq', collection: 'blog', label: 'Help' }, {}), '/blog');
  assert.equal(tabPath({ id: 'nav_1', collection: 'All', label: 'All' }, {}), '/collections/all');
  assert.match(tabPath({ id: 'services', collection: 'Hospital Bed', label: 'Beds' }, {}), /^\/collections\/hospital-bed/);
  assert.equal(pathOf('constructor', {}).startsWith('/collections/'), true);
  assert.equal(isCurrent('/blog', { tab: 'faq' }, {}), true);
  assert.equal(isCurrent('/pages/about', { tab: 'page', pageSlug: 'about' }, {}), true);
  assert.equal(isCurrent('/pages/about', { tab: 'page', pageSlug: 'other' }, {}), false);
});

test("staff's own pages: addresses", () => {
  const pages = [{ id: 'a', title: 'About us', slug: 'about-us' }];
  assert.equal(freeSlug('About us', pages), 'about-us-2');
  assert.equal(freeSlug('Privacy', pages) !== 'about-us', true);
  assert.equal(pageProblem(pages[0], pages), null);
  assert.match(pageProblem({ id: 'b', title: 'X', slug: 'about-us' }, pages), /already uses/);
  assert.match(pageProblem({ id: 'b', title: 'X', slug: 'terms' }, pages), /policy/);
  assert.match(pageProblem({ id: 'b', title: 'X', slug: 'Not ok' }, pages), /small letters/);
  assert.match(pageProblem({ id: 'b', title: ' ', slug: 'x' }, pages), /name/);
  assert.deepEqual(parsePath('/pages/about-us'), { tab: 'page', pageSlug: 'about-us' });
  assert.equal(parsePath('/pages/terms').tab, 'legal');
  assert.equal(pathFor({ tab: 'page', pageSlug: 'about-us' }), '/pages/about-us');
});

test('own colours stay readable', () => {
  for (const hex of ['#ffff00', '#ff8800', '#00ffcc', '#ffffff', '#1b7e74']) {
    const [h, s, l] = readable(hex);
    const f = (n) => { const k = (n + h / 30) % 12; return l / 100 - (s / 100) * Math.min(l / 100, 1 - l / 100) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    const back = `#${[0, 8, 4].map(n => Math.round(f(n) * 255).toString(16).padStart(2, '0')).join('')}`;
    assert.ok(contrastWithWhite(back) >= 4.5, hex);
  }
  assert.equal(isDark('#0f172a'), true);
  assert.equal(isDark('#ffeecc'), false);
  assert.deepEqual(themeOf({ themeColor: 'red;}', fontName: 'Evil' }).style, {});
  assert.equal(themeOf({}).className, 'theme-teal product-list-white');
});
