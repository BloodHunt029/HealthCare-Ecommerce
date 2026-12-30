// Addresses of the admin screens (/admin/orders), so refresh and the back button keep the screen.
const PATHS = {
  dashboard: '', orders: 'orders', leads: 'callbacks', customers: 'customers', products: 'products', inventory: 'stock',
  collections: 'collections', discounts: 'discounts', content: 'content', storefront: 'online-store', settings: 'settings'
};

export const adminPath = (screen) => `/admin${PATHS[screen] ? `/${PATHS[screen]}` : ''}`;
export const adminScreen = (path) => {
  const part = String(path).toLowerCase().split('/')[2] || '';
  return Object.keys(PATHS).find(screen => PATHS[screen] === part) || 'dashboard';
};

/** Set by a form with changes that aren't saved yet: App asks before leaving it. */
export const unsaved = { current: false };
