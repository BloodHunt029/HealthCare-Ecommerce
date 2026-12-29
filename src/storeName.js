// The store was renamed. Settings saved in the database still hold the old names until someone
// saves them again in the admin, so they are corrected as they are read.
// The placeholder phone number is corrected the same way; any other saved number is kept.
// Email addresses, web addresses and product brands are left alone.
export const STORE_NAME = 'AyuMedCare';

const OLD_COPYRIGHT = /AeonCare\. Partner of AeonCare\.in\. India CDSCO labeling compliant\./g;
const OLD_NAME = /\b(?:AeonCare Healthcare Supply|AeonCare|CureCare)\b(?!\.\w)/g;
const FIELDS = ['storeName', 'razorpayMerchantName', 'logoText', 'footerText', 'footerSupportTitle', 'footerContactAddress', 'footerCopyrightText'];

export const STORE_PHONE = '+91 93425 63200';
const OLD_PHONE = '9840123456';
const PHONE_FIELDS = ['storePhone', 'whatsappPhone', 'footerContactPhone'];

export function withStoreName(saved) {
  if (!saved || typeof saved !== 'object') return saved;
  const result = { ...saved };
  for (const field of FIELDS) {
    if (typeof result[field] === 'string') {
      result[field] = result[field].replace(OLD_COPYRIGHT, `${STORE_NAME}.`).replace(OLD_NAME, STORE_NAME);
    }
  }
  for (const field of PHONE_FIELDS) {
    if (typeof result[field] === 'string' && result[field].replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '') === OLD_PHONE) {
      result[field] = STORE_PHONE;
    }
  }
  return result;
}

const OLD_BRAND = /^aeon\s*-?care$/i;

/** The store's own-brand products follow the new name. Links and picture addresses are not touched. */
export function withProductBrand(product) {
  const brand = OLD_BRAND.test(String(product.brand || '').trim()) ? STORE_NAME : product.brand;
  const description = typeof product.description === 'string' && /aeoncare/i.test(product.description)
    // Split into tags and text, and change the text only
    ? product.description.split(/(<[^>]*>)/).map(part => (part.startsWith('<') ? part : part
      .replace(/(?<![/@#.\w])aeoncare(?:\.in\b(?!\/)|\b)/gi, STORE_NAME)
      .replace(/\baeoncares\b/gi, `${STORE_NAME}'s`))).join('')
    : product.description;
  if (brand === product.brand && description === product.description) return product;
  return { ...product, brand, description };
}
