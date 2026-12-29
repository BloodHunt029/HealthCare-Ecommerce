// Settings that also appear in the footer, logo and headline: src/storeSettings.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { changedFields, layoutFromSettings } from '../../src/storeSettings.js';

const settings = { storeName: 'AyuMedCare', slogan: 'Care at home.', addressLine1: '114 High Rd', addressLine2: 'Porur', city: 'Chennai', state: 'Tamil Nadu', pincode: '600089', storePhone: '1', storeEmail: 'a@b.in', freeShippingThreshold: 2000 };
const layout = { heroTitle: 'My own headline', footerContactPhone: '2', footerCopyrightText: '© 2026 AyuMedCare.', announcementBar: 'Free delivery above ₹2,000!' };

test('changing one setting leaves everything edited in Online Store alone', () => {
  assert.deepEqual(layoutFromSettings(settings, { ...settings, storePhone: '3' }, layout), { footerContactPhone: '3' });
  assert.deepEqual(layoutFromSettings(settings, { ...settings, gstNumber: 'X' }, layout), {});
});

test('name, address and free delivery changes reach every place that shows them', () => {
  assert.deepEqual(layoutFromSettings(settings, { ...settings, storeName: 'NewCare' }, layout), {
    logoText: 'NewCare', footerCopyrightText: '© 2026 NewCare.', footerContactAddress: 'NewCare, 114 High Rd, Porur, Chennai, Tamil Nadu 600089'
  });
  assert.equal(layoutFromSettings(settings, { ...settings, freeShippingThreshold: 150000 }, layout).announcementBar, 'Free delivery above ₹1,50,000!');
});

test('only fields that really changed are saved', () => {
  assert.deepEqual(changedFields({ a: 1, list: [{ x: 1 }], c: 'x' }, { a: 1, list: [{ x: 1 }], c: '', d: undefined }), { c: '' });
});
