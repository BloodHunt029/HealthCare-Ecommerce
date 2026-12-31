// Server-side pricing: the browser's prices and totals are never trusted.
// Pure functions only (no Firebase), so they can be unit-tested directly.

export class PricingError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code; // invalid-argument | not-found | failed-precondition
  }
}

export const MAX_LINES = 50;
export const MAX_QTY = 99;
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 2000;
export const DEFAULT_SHIPPING_FEE = 150;
export const DEFAULT_PICKUP_ADDRESS = 'Maduravoyal, Chennai';

/** Where shoppers can collect an order themselves, or '' when pickup isn't offered. */
export const pickupPlace = (settings) =>
  settings?.enablePickup === false ? '' : String(settings?.pickupAddress ?? DEFAULT_PICKUP_ADDRESS).trim().substring(0, 300);

// Sizes, packs or colours: product.options = [{ name, price, mrp, soldOut }]. They share the product's stock.
export const hasOptions = (product) => Array.isArray(product?.options) && product.options.length > 1;
export const findOption = (product, name) => (hasOptions(product) && product.options.find(o => o.name === name)) || null;

/** Hired out by phone or WhatsApp, never sold through the cart. */
export const isRental = (product) => /\brent(al)?\b/i.test(product?.title || '');

// Lower prices for larger quantities: product.bulkPrices = [{ qty, off }], `off` rupees less for each piece.
// The highest quantity reached counts. Same rule as src/cart.js; functions/test/cart.test.js compares them.
export const bulkOff = (product, qty) => (Array.isArray(product?.bulkPrices) ? product.bulkPrices : [])
  .filter(t => Number.isInteger(t?.qty) && t.qty >= 2 && t.qty <= qty && Number(t.off) > 0)
  .sort((a, b) => a.qty - b.qty).at(-1)?.off || 0;

const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => Math.round(paise) / 100;

const taxRate = (v) => (v !== '' && v != null && Number(v) >= 0 ? Number(v) : null);

const isActiveCoupon = (d) => (d.active ?? d.isActive ?? false) === true;
const couponType = (d) => d.discountType || d.type || 'percentage';

// Normalise and validate the cart lines sent by the browser: only ids, quantities and variants are used.
export function normalizeItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new PricingError('invalid-argument', 'Your cart is empty.');
  }
  if (items.length > MAX_LINES) {
    throw new PricingError('invalid-argument', `A single order can contain at most ${MAX_LINES} lines.`);
  }
  return items.map((item) => {
    const id = typeof item?.id === 'string' || typeof item?.id === 'number' ? String(item.id).trim() : '';
    const qty = Number(item?.qty);
    if (!id) throw new PricingError('invalid-argument', 'A cart item is missing its product id.');
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      throw new PricingError('invalid-argument', `Quantity must be a whole number between 1 and ${MAX_QTY}.`);
    }
    if (item.type && item.type !== 'buy') {
      throw new PricingError('invalid-argument', 'Rentals cannot be ordered online yet. Please request a callback.');
    }
    const variant = item.variant == null ? null : String(item.variant).substring(0, 100);
    return { id, qty, variant };
  });
}

// Find an active coupon and check it against the subtotal. Returns null when no code was given.
export function resolveCoupon(couponCode, discounts, subtotalPaise) {
  const code = String(couponCode || '').trim().toUpperCase();
  if (!code) return null;

  const coupon = (Array.isArray(discounts) ? discounts : [])
    .find(d => String(d?.code || '').toUpperCase() === code && isActiveCoupon(d));
  if (!coupon) throw new PricingError('failed-precondition', `Coupon ${code} is not valid.`);

  const minOrderPaise = toPaise(coupon.minOrder || 0);
  if (subtotalPaise < minOrderPaise) {
    throw new PricingError('failed-precondition', `Coupon ${code} needs a minimum order of ₹${coupon.minOrder}.`);
  }

  const limit = Number(coupon.limit) || 0;
  if (limit > 0 && (Number(coupon.usageCount) || 0) >= limit) {
    throw new PricingError('failed-precondition', `Coupon ${code} has reached its usage limit.`);
  }

  return { ...coupon, code };
}

/**
 * Price an order from trusted product data.
 * @param {object} args
 * @param {Array} args.items          lines from the browser: [{ id, qty, variant }]
 * @param {Map|object} args.products  trusted products keyed by id
 * @param {Array} args.discounts      trusted coupon list
 * @param {object} args.settings      trusted store settings
 * @param {string} [args.couponCode]
 * @param {boolean} [args.pickup]     the shopper collects the order: no delivery fee
 */
export function priceOrder({ items, products, discounts, settings, couponCode, pickup = false }) {
  const lines = normalizeItems(items);
  const getProduct = (id) => (products instanceof Map ? products.get(id) : products?.[id]);

  // Stock is checked per product across all of its lines (variants share stock)
  const qtyByProduct = new Map();
  lines.forEach(l => qtyByProduct.set(l.id, (qtyByProduct.get(l.id) || 0) + l.qty));

  for (const [id, qty] of qtyByProduct) {
    const product = getProduct(id);
    if (!product) throw new PricingError('not-found', 'An item in your cart is no longer available. Please remove it and try again.');
    if (['draft', 'archived'].includes(String(product.status || '').toLowerCase())) {
      throw new PricingError('failed-precondition', `"${product.title}" is no longer available.`);
    }
    if (typeof product.stock === 'number' && qty > product.stock && product.inventoryPolicy !== 'continue') {
      throw new PricingError('failed-precondition',
        product.stock > 0
          ? `Only ${product.stock} of "${product.title}" left in stock.`
          : `"${product.title}" is out of stock.`);
    }
  }

  let subtotalPaise = 0;
  const pricedLines = lines.map(l => {
    const product = getProduct(l.id);
    if (isRental(product)) throw new PricingError('failed-precondition', `"${product.title}" is for rent. Please contact us to arrange it.`);
    const option = findOption(product, l.variant);
    if (hasOptions(product) && !option) throw new PricingError('failed-precondition', `Please choose a size or type for "${product.title}".`);
    if (option?.soldOut) throw new PricingError('failed-precondition', `"${product.title}" (${option.name}) is out of stock.`);
    const fullPaise = toPaise(option ? option.price : product.price);
    if (!Number.isFinite(fullPaise) || fullPaise <= 0) {
      throw new PricingError('failed-precondition', `"${product.title}" has no valid price.`);
    }
    const offPaise = toPaise(bulkOff(product, qtyByProduct.get(l.id))); // sizes of one product count together
    const pricePaise = offPaise < fullPaise ? fullPaise - offPaise : fullPaise;
    const lineTotalPaise = pricePaise * l.qty;
    subtotalPaise += lineTotalPaise;
    return {
      id: l.id,
      title: String(product.title || ''),
      image: product.image || null,
      sku: product.sku || null,
      variant: l.variant,
      type: 'buy',
      qty: l.qty,
      price: toRupees(pricePaise),
      lineTotal: toRupees(lineTotalPaise),
      // Kept with the order, so a later rate change doesn't alter its invoice
      gstRate: taxRate(product.gstRate) ?? taxRate(settings?.taxRate),
      hsnCode: String(product.hsnCode || '').trim() || null
    };
  });

  const coupon = resolveCoupon(couponCode, discounts, subtotalPaise);

  let discountPaise = 0;
  let freeShipping = false;
  if (coupon) {
    const type = couponType(coupon);
    const value = Number(coupon.value) || 0;
    if (type === 'percentage') {
      discountPaise = Math.round(subtotalPaise * Math.min(Math.max(value, 0), 100) / 100);
    } else if (type === 'fixed') {
      discountPaise = Math.min(toPaise(Math.max(value, 0)), subtotalPaise);
    } else if (type === 'freeship') {
      freeShipping = true;
    }
  }

  const thresholdPaise = toPaise(settings?.freeShippingThreshold ?? DEFAULT_FREE_SHIPPING_THRESHOLD);
  const feePaise = toPaise(settings?.shippingFee ?? DEFAULT_SHIPPING_FEE);
  const shippingPaise = pickup || freeShipping || subtotalPaise >= thresholdPaise ? 0 : feePaise;

  const totalPaise = Math.max(0, subtotalPaise - discountPaise + shippingPaise);

  return {
    items: pricedLines,
    subtotal: toRupees(subtotalPaise),
    discountAmount: toRupees(discountPaise),
    couponCode: coupon ? coupon.code : null,
    shippingFee: toRupees(shippingPaise),
    total: toRupees(totalPaise),
    totalPaise
  };
}

// ---------- customer / address validation ----------

const clean = (v, max) => String(v ?? '').trim().substring(0, max);

export function validateCheckoutDetails({ customer, shippingAddress, gstDetails, deliveryMethod, customerNote }, settings) {
  const pickup = deliveryMethod === 'pickup';
  const place = pickup ? pickupPlace(settings) : '';
  const name = clean(customer?.name, 100);
  const phoneDigits = String(customer?.phone ?? '').replace(/\D/g, '');
  const email = clean(customer?.email, 200).toLowerCase();
  const address = clean(shippingAddress?.address, 300);
  const city = clean(shippingAddress?.city, 60);
  const pincode = String(shippingAddress?.pincode ?? '').replace(/\s/g, '');

  if (!name) throw new PricingError('invalid-argument', 'Please enter the recipient name.');
  if (phoneDigits.length < 10 || phoneDigits.length > 13) {
    throw new PricingError('invalid-argument', 'Please enter a valid 10-digit mobile number.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new PricingError('invalid-argument', 'Please enter a valid email address, or leave it empty.');
  }
  if (pickup) {
    if (!place) throw new PricingError('failed-precondition', 'Store pickup is not available right now. Please choose delivery.');
  } else {
    if (!address) throw new PricingError('invalid-argument', 'Please enter the delivery address.');
    if (!city) throw new PricingError('invalid-argument', 'Please enter the city.');
    if (!/^[1-9][0-9]{5}$/.test(pincode)) throw new PricingError('invalid-argument', 'Please enter a valid 6-digit pincode.');
  }

  let gst = null;
  if (gstDetails && (gstDetails.gstNumber || gstDetails.companyName)) {
    const gstNumber = clean(gstDetails.gstNumber, 15).toUpperCase();
    if (!/^[0-9]{2}[A-Z0-9]{13}$/.test(gstNumber)) {
      throw new PricingError('invalid-argument', 'Please enter a valid 15-character GSTIN.');
    }
    gst = { companyName: clean(gstDetails.companyName, 150), gstNumber };
  }

  const phone = phoneDigits.length === 10 ? `+91${phoneDigits}` : `+${phoneDigits}`;

  return {
    customer: { name, phone, email: email || null },
    deliveryMethod: pickup ? 'pickup' : 'delivery',
    // For pickup this is the shop's own address, as it was when the order was placed
    shippingAddress: pickup ? { name, phone, address: place, city: '', pincode: '' } : { name, phone, address, city, pincode },
    gstDetails: gst,
    customerNote: clean(customerNote, 300) || null
  };
}

// Indian financial year label for invoice numbers, e.g. 2026-27 (April to March)
export function financialYear(date = new Date()) {
  const india = new Date(date.getTime() + 330 * 60 * 1000); // the server's clock is UTC
  const y = india.getUTCFullYear();
  const start = india.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function formatInvoiceNumber(fy, seq) {
  return `INV/${fy}/${String(seq).padStart(5, '0')}`;
}
