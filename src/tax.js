// GST on invoices. Prices include GST, so the tax is worked out backwards from what was charged.

const paise = (n) => Math.round((Number(n) || 0) * 100);
const isRate = (v) => v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0;

/** A product's GST rate (%) and HSN code. Without its own rate, the store's default applies. */
export const productTax = (product, settings) => ({
  gstRate: Number([product?.gstRate, settings?.taxRate].find(isRate) ?? 0),
  hsnCode: String(product?.hsnCode || '').trim()
});

/**
 * Delivered outside the store's state (IGST instead of CGST + SGST)? Decided by the buyer's GSTIN
 * if there is one, else by pincode, which is only known here for stores in Tamil Nadu (60-64).
 */
export function isInterState(order, settings) {
  const seller = String(settings?.gstNumber || '').slice(0, 2);
  const buyer = String(order.gstDetails?.gstNumber || '').slice(0, 2);
  if (/^\d{2}$/.test(seller) && /^\d{2}$/.test(buyer)) return seller !== buyer;
  const pincode = String(order.shippingAddress?.pincode || '').trim();
  const inTamilNadu = seller === '33' || /tamil\s*nadu/i.test(settings?.state || '');
  return inTamilNadu && /^\d{6}$/.test(pincode) && !/^6[0-4]/.test(pincode);
}

/**
 * Tax for every line of an order. The order's discount and delivery charge are shared across the
 * lines by value, so the lines always add up to the order total. Amounts are in rupees.
 */
export function invoiceTax(order, products, settings) {
  const items = order.items || [];
  const gross = items.map(i => paise(i.price) * (Number(i.qty) || 0));
  const grossTotal = gross.reduce((a, b) => a + b, 0);
  const total = paise(order.total);
  const interState = isInterState(order, settings);

  let left = total;
  const byRate = new Map();
  const lines = items.map((item, n) => {
    // The rate saved with the order wins, so later changes don't alter old invoices
    const now = productTax(products.find(p => String(p.id) === String(item.id)), settings);
    const gstRate = isRate(item.gstRate) ? Number(item.gstRate) : now.gstRate;
    const charged = n === items.length - 1 ? left : grossTotal ? Math.round(total * gross[n] / grossTotal) : 0;
    left -= charged;
    // CGST and SGST must be equal, so round half the tax and double it
    const tax = 2 * Math.round(charged * gstRate / (100 + gstRate) / 2);
    const sum = byRate.get(gstRate) || { gstRate, taxable: 0, tax: 0 };
    sum.taxable += charged - tax;
    sum.tax += tax;
    byRate.set(gstRate, sum);
    return { title: item.title, variant: item.variant || null, qty: item.qty, price: Number(item.price) || 0, amount: gross[n] / 100,
      hsnCode: item.hsnCode || now.hsnCode, gstRate, taxable: (charged - tax) / 100, tax: tax / 100 };
  });
  const rates = [...byRate.values()].sort((a, b) => a.gstRate - b.gstRate)
    .map(r => ({ gstRate: r.gstRate, taxable: r.taxable / 100, tax: r.tax / 100 }));
  return { lines, rates, interState, total: total / 100 };
}

/** Text that is safe inside HTML: names and addresses on printed pages are typed by customers. */
export const escapeHtml = (v) => String(v ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
