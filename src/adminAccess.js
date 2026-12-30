// Which staff role sees which admin screen. firestore.rules enforces the same on the data.
const ALL = 'Super Admin';
const ORDERS = 'Order/Support Agent';
const CATALOG = 'Store/Catalog Manager';
const MARKETING = 'Marketing Manager';
const CONTENT = 'Content Editor';

export const SCREEN_ROLES = {
  dashboard: [ALL, ORDERS, CATALOG, MARKETING, CONTENT],
  orders: [ALL, ORDERS],
  leads: [ALL, ORDERS],
  customers: [ALL, ORDERS],
  products: [ALL, CATALOG],
  inventory: [ALL, CATALOG],
  collections: [ALL, CATALOG],
  discounts: [ALL, MARKETING],
  content: [ALL, CATALOG, CONTENT],
  storefront: [ALL, CATALOG, CONTENT],
  settings: [ALL]
};

export const canOpen = (screen, role) => !!SCREEN_ROLES[screen]?.includes(role);
