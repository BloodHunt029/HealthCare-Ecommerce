// Links for reaching the store, from the numbers in Store Settings.
export const phoneHref = (settings) => `tel:${String(settings?.storePhone || '').replace(/[^\d+]/g, '')}`;
export const whatsappHref = (settings, text) =>
  `https://wa.me/${String(settings?.whatsappPhone || settings?.storePhone || '').replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
