import { productSlug } from './routing.js';

// Links for reaching the store, from the numbers in Store Settings.
export const phoneHref = (settings) => `tel:${String(settings?.storePhone || '').replace(/[^\d+]/g, '')}`;
export const whatsappHref = (settings, text) =>
  `https://wa.me/${String(settings?.whatsappPhone || settings?.storePhone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
/** WhatsApp message about one product, with a link so staff know exactly which. */
export const productQuestion = (product) =>
  `Hello, I'm interested in ${product.title} (₹${Number(product.price).toLocaleString('en-IN')}).\n${window.location.origin}/products/${encodeURIComponent(productSlug(product))}`;
