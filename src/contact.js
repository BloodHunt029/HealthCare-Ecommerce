import { productSlug } from './routing.js';

// Links for reaching the store, from the numbers in Store Settings.
export const phoneHref = (settings) => `tel:${String(settings?.storePhone || '').replace(/[^\d+]/g, '')}`;
export const whatsappHref = (settings, text) =>
  `https://wa.me/${String(settings?.whatsappPhone || settings?.storePhone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
const linkTo = (product) => `${window.location.origin}/products/${encodeURIComponent(productSlug(product))}`;
/** WhatsApp messages about one product, with a link so staff know exactly which. */
export const productQuestion = (product, option) =>
  `Hello, I'm interested in ${product.title}${option ? `, ${option.name}` : ''} (₹${Number((option || product).price).toLocaleString('en-IN')}).\n${linkTo(product)}`;
export const rentQuestion = (product) => `Hello, I would like to rent this: ${product.title}. Is it available, and what does it cost?\n${linkTo(product)}`;
export const backInStockRequest = (product) => `Hello, please tell me when this is back in stock: ${product.title}\n${linkTo(product)}`;
