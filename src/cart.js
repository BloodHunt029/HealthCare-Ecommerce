// Cart rules shown to shoppers. The server (functions/src/pricing.js) prices every order again and
// has the final say; functions/test/cart.test.js checks that both give the same totals.

export const MAX_QTY = 99;
export const DEFAULT_FREE_SHIPPING_THRESHOLD = 2000;
export const DEFAULT_SHIPPING_FEE = 150;
export const DEFAULT_PICKUP_ADDRESS = 'Maduravoyal, Chennai';

/** Where shoppers can collect an order themselves, or '' when pickup isn't offered. */
export const pickupPlace = (settings) =>
  settings?.enablePickup === false ? '' : String(settings?.pickupAddress ?? DEFAULT_PICKUP_ADDRESS).trim();

// Sizes, packs or colours: product.options = [{ name, price, mrp, soldOut }]. They share the product's stock.
export const hasOptions = (product) => Array.isArray(product?.options) && product.options.length > 1;
export const findOption = (product, name) => (hasOptions(product) && product.options.find(o => o.name === name)) || null;

/** Hired out by phone or WhatsApp, never sold through the cart. */
export const isRental = (product) => /\brent(al)?\b/i.test(product?.title || '');

/** { from, varies }: the lowest price, and whether other options cost more. */
export const priceRange = (product) => {
  const prices = hasOptions(product) ? product.options.map(o => Number(o.price)) : [Number(product?.price) || 0];
  return { from: Math.min(...prices), varies: Math.max(...prices) > Math.min(...prices) };
};

/** Lower prices for larger quantities, smallest first: [{ qty, off }], `off` rupees less for each piece. Same rule as the server. */
export const bulkPrices = (product) => (Array.isArray(product?.bulkPrices) ? product.bulkPrices : [])
  .filter(t => Number.isInteger(t?.qty) && t.qty >= 2 && Number(t.off) > 0)
  .sort((a, b) => a.qty - b.qty);

/** The price of one piece when `qty` pieces of the product, of any size, are bought together. */
export const unitPrice = (product, option, qty) => {
  const full = Number((option || product)?.price) || 0;
  const off = Number(bulkPrices(product).filter(t => t.qty <= qty).at(-1)?.off) || 0;
  return off < full ? round(full - off) : full;
};

/**
 * Keep selling when stock runs out? The older allowBackorder field is ignored on purpose: the first
 * CSV import set it on every product, including those that must not be oversold.
 */
export const canBackorder = (product) => product?.inventoryPolicy === 'continue';

/** How many of a product one order can contain: 0 means out of stock. */
export const maxQuantity = (product) =>
  typeof product?.stock === 'number' && !canBackorder(product) ? Math.max(0, Math.min(product.stock, MAX_QTY)) : MAX_QTY;

export const cartItemKey = (item) =>
  item.cartItemId || `${item.id}_${item.type || 'buy'}_${item.variant ? String(item.variant).replace(/\s+/g, '_') : 'std'}`;

/**
 * Cart lines with today's price and stock. `catalogReady` is false until the live catalogue has
 * loaded; before that, a missing product isn't reported as unavailable.
 */
export function cartLines(cart, products, catalogReady) {
  const byId = new Map(products.map(p => [String(p.id), p]));
  const inCart = new Map();
  cart.forEach(i => inCart.set(String(i.id), (inCart.get(String(i.id)) || 0) + i.qty));

  return cart.map(item => {
    const product = byId.get(String(item.id));
    // Sizes of one product share its stock
    const others = inCart.get(String(item.id)) - item.qty;
    const max = product ? Math.max(0, maxQuantity(product) - others) : item.qty;
    const option = findOption(product, item.variant);
    let problem = null;
    if (!product && catalogReady) problem = 'No longer available. Please remove it.';
    else if (isRental(product)) problem = 'This is for rent, not for sale. Please remove it and contact us to rent it.';
    else if (product && maxQuantity(product) === 0) problem = 'Out of stock. Please remove it.';
    else if (hasOptions(product) && !option) problem = 'Please remove this and choose the size or type again on its page.';
    else if (option?.soldOut) problem = `${option.name} is out of stock. Please remove it.`;
    else if (product && item.qty > max) problem = canBackorder(product)
      ? `At most ${MAX_QTY} per order. Please reduce the quantity.`
      : `Only ${maxQuantity(product)} in stock. Please reduce the quantity.`;
    const backorder = !problem && canBackorder(product) && typeof product.stock === 'number' && inCart.get(String(item.id)) > product.stock;
    const fullPrice = Number((option || product)?.price ?? item.price) || 0;
    const together = inCart.get(String(item.id));
    const price = product ? unitPrice(product, option, together) : fullPrice;
    const next = bulkPrices(product).find(t => t.qty > together && t.qty - together <= max - item.qty && t.off < fullPrice);
    return {
      key: cartItemKey(item), id: item.id, qty: item.qty, variant: item.variant || null, optionName: product?.optionName || 'Size', type: item.type || 'buy',
      title: product?.title || item.title, image: product?.image || item.image,
      price, fullPrice, lineTotal: round(price * item.qty), max, problem, backorder,
      nextPrice: next && !problem ? { more: next.qty - together, price: round(fullPrice - next.off) } : null
    };
  });
}

const round = (n) => Math.round(n * 100) / 100;
const typeOf = (coupon) => coupon.discountType || coupon.type || 'percentage';

/** Why a coupon can't be used, or null. */
export function couponProblem(coupon, subtotal) {
  if (!coupon || (coupon.active ?? coupon.isActive ?? false) !== true) return 'This coupon code is not valid.';
  if (subtotal < (Number(coupon.minOrder) || 0)) {
    return `This coupon needs an order of at least ₹${Number(coupon.minOrder).toLocaleString('en-IN')}.`;
  }
  const limit = Number(coupon.limit) || 0;
  if (limit > 0 && (Number(coupon.usageCount) || 0) >= limit) return 'This coupon has been fully used.';
  return null;
}

export function cartTotals(lines, settings, coupon, pickup = false) {
  const subtotal = round(lines.reduce((sum, l) => sum + l.lineTotal, 0));
  const applied = coupon && !couponProblem(coupon, subtotal) ? coupon : null;
  const value = Math.max(0, Number(applied?.value) || 0);

  let discount = 0;
  if (applied && typeOf(applied) === 'percentage') discount = round(subtotal * Math.min(value, 100) / 100);
  if (applied && typeOf(applied) === 'fixed') discount = Math.min(value, subtotal);

  const threshold = Number(settings?.freeShippingThreshold ?? DEFAULT_FREE_SHIPPING_THRESHOLD);
  const fee = Number(settings?.shippingFee ?? DEFAULT_SHIPPING_FEE);
  const freeShipping = pickup || lines.length === 0 || subtotal >= threshold || (applied && typeOf(applied) === 'freeship');
  const shipping = freeShipping ? 0 : fee;
  return { subtotal, discount, shipping, total: round(Math.max(0, subtotal - discount + shipping)), toFreeShipping: freeShipping ? 0 : round(threshold - subtotal) };
}

/** 10-digit Indian mobile number, or '' if it isn't one. Accepts +91 and 0 prefixes. */
export const mobileNumber = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '').replace(/^(?:91|0)(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? digits : '';
};

/** Problems with the checkout form, by field. Empty when it can be submitted. */
export function checkoutErrors(form) {
  const errors = {};
  const empty = (v) => !String(v || '').trim();
  if (empty(form.name)) errors.name = 'Enter the name of the person receiving the order.';
  if (!mobileNumber(form.phone)) errors.phone = 'Enter a 10-digit mobile number.';
  if (!empty(form.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Check this email address, or leave it empty.';
  if (!form.pickup) {
    if (empty(form.address)) errors.address = 'Enter the house number, street and area.';
    if (empty(form.city)) errors.city = 'Enter the city or town.';
    if (!/^[1-9]\d{5}$/.test(form.pincode)) errors.pincode = 'Enter a 6-digit pincode.';
  }
  if (form.gst) {
    if (empty(form.gstCompany)) errors.gstCompany = 'Enter the registered business name.';
    if (!/^\d{2}[A-Z0-9]{13}$/i.test(String(form.gstNumber || '').trim())) errors.gstNumber = 'Enter the 15-character GSTIN.';
  }
  return errors;
}

// Placeholder UPI ID from the original demo settings: never ask a customer to pay it
const DEMO_UPI = 'aeoncare@okicici';
export const storeUpiId = (settings) => {
  const id = String(settings?.upiId || '').trim();
  return id.includes('@') && id !== DEMO_UPI ? id : '';
};

export function paymentMethods(settings, pickup = false) {
  return [
    settings?.enableRazorpay !== false && { id: 'razorpay', title: 'Pay online', note: 'UPI, card or net banking, through Razorpay' },
    settings?.enableUpiDirect !== false && storeUpiId(settings) && { id: 'upi', title: 'UPI transfer', note: `Pay from your UPI app after ordering. We confirm it before ${pickup ? 'you collect' : 'dispatch'}.` },
    settings?.enableCod !== false && (pickup
      ? { id: 'cod', title: 'Pay at pickup', note: 'Pay when you collect your order' }
      : { id: 'cod', title: 'Cash on delivery', note: 'Pay when your order arrives' })
  ].filter(Boolean);
}
