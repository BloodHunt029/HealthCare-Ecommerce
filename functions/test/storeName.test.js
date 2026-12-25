import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStoreName, withProductBrand } from '../../src/storeName.js';

test('old names saved in the database are shown as the new one', () => {
  assert.deepEqual(withStoreName({
    storeName: 'CureCare', razorpayMerchantName: 'AeonCare Healthcare Supply', storeEmail: 'billing@aeoncare.in',
    footerContactAddress: 'CureCare, 114 First Floor', logoText: 'My Shop',
    footerCopyrightText: '© 2026 AeonCare. Partner of AeonCare.in. India CDSCO labeling compliant. All rights reserved.'
  }), {
    storeName: 'AyuMedCare', razorpayMerchantName: 'AyuMedCare', storeEmail: 'billing@aeoncare.in',
    footerContactAddress: 'AyuMedCare, 114 First Floor', logoText: 'My Shop',
    footerCopyrightText: '© 2026 AyuMedCare. All rights reserved.'
  });
});

test('own-brand products show the new brand; links, pictures and other brands are kept', () => {
  for (const brand of ['AEONCARE', 'Aeon Care', 'Aeoncare']) assert.equal(withProductBrand({ brand }).brand, 'AyuMedCare');
  const other = { brand: 'KingFa', description: 'x' };
  assert.equal(withProductBrand(other), other);
  const p = withProductBrand({
    brand: 'AeonCare', image: 'https://cdn/x-AeonCare.png',
    description: '<a href="https://aeoncare.in/collections/x">Our store "AEONCARE"</a> best price from AeonCare.in, with Aeoncares <b>chair</b>, https://aeoncare.in/x'
  });
  assert.equal(p.image, 'https://cdn/x-AeonCare.png');
  assert.equal(p.description, '<a href="https://aeoncare.in/collections/x">Our store "AyuMedCare"</a> best price from AyuMedCare, with AyuMedCare\'s <b>chair</b>, https://aeoncare.in/x');
});
