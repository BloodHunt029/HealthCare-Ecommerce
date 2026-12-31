import React, { createContext, useState, useEffect, useMemo, useRef } from 'react';
import { canOpen } from '../adminAccess';
import { cleanCustomer, withCustomer, withOrder } from '../customers';
import { newProductFromCsv } from '../productCsv';
import { istDate, istStamp } from '../time';
import { isPickup } from '../orders';
import { DEFAULT_PICKUP_ADDRESS, hasOptions } from '../cart';
import { db, auth, serverTimestamp, deleteField, doc, setDoc, getDoc, getDocs, getDocsFromServer, arrayUnion, runTransaction, callFunction, writeBatch, onSnapshot, collection, deleteDoc, onIdTokenChanged, signOut, query, where } from '../config/firebase';
import { PUBLISHED_STATUS, isPublished, withoutCost, deduplicateProducts, applyChanges, allCopyIds } from '../catalog';
import { withStoreName, withProductBrand } from '../storeName';
import { track, trackItems } from '../tracking';
import { applyDocs, changedSince, clearCopies, isUsable, readCopy, saveCopy } from '../staffCatalog';
import { changedFields, layoutFromSettings } from '../storeSettings';
import { CheckCircle2, AlertTriangle, X, Info } from 'lucide-react';

export const AppContext = createContext();

// Shown until the store has saved its own
const initialDiscounts = [
  { code: 'WELCOME10', discountType: 'percentage', value: 10, minOrder: 1000, active: true },
  { code: 'FLAT500', discountType: 'fixed', value: 500, minOrder: 5000, active: true }
];

const initialFAQs = [
  { id: 'f1', question: 'How quickly is medical equipment delivered in Chennai?', answer: 'We offer express 4 to 8 hour doorstep delivery and technician setup for hospital beds and oxygen concentrators within Chennai city limits.' },
  { id: 'f2', question: 'What documents are needed to rent equipment?', answer: 'A valid Government photo ID (Aadhaar or Driving License) and refundable security deposit are required upon delivery.' }
];

const initialBlogs = [
  { 
    id: 'b1', 
    title: 'How to Choose the Right Hospital Bed for Elderly Home Recovery', 
    category: 'Home Care', 
    author: 'Dr. S. Ranganathan (Senior Physiatrist)', 
    date: '2026-06-20', 
    summary: 'Choosing the right medical cot is crucial for post-surgery and elderly home care. Learn the differences between manual 2-function, semi-electric, and 5-function ICU beds.', 
    content: 'Home care recovery requires careful assessment of patient mobility and caregiver strength. A 5-function electric bed provides independent remote controls for head elevation, leg elevation, and overall height adjustment.' 
  }
];

const initialStoreSettings = {
  storeName: 'AyuMedCare',
  domain: 'health-care-ecommerce.vercel.app',
  storeEmail: 'billing@aeoncare.in',
  storePhone: '+91 93425 63200',
  whatsappPhone: '+919342563200',
  slogan: 'Caring for your family, right at home.',
  addressLine1: '114 First Floor, Mount Poonamallee High Rd',
  addressLine2: 'Porur',
  city: 'Chennai',
  state: 'Tamil Nadu',
  pincode: '600089',
  country: 'India',
  taxRate: 12,
  gstNumber: '',
  panNumber: '',
  taxMode: 'inclusive',
  currencySymbol: '₹',
  currencyCode: 'INR',
  freeShippingThreshold: 2000,
  enablePickup: true,
  pickupAddress: DEFAULT_PICKUP_ADDRESS,
  
  // Payment Gateway Configurations
  enableRazorpay: true,
  razorpayKeyId: 'rzp_test_98401234567890',
  razorpayKeySecret: '',
  razorpayMode: 'test',
  razorpayMerchantName: 'AyuMedCare',

  enablePayPal: true,
  paypalClientId: 'client_id_paypal_aeoncare_98401',
  paypalSecretKey: '',
  paypalMode: 'sandbox',
  paypalCurrency: 'USD',

  enableCod: true,
  enableUpiDirect: true,
  upiId: '',

  // Automated WhatsApp & SMS Settings
  enableWhatsappAlerts: true,
  enableSmsAlerts: true,
  whatsappSenderId: 'AEONCARE_BIZ',
  smsApiKey: ''
};

const initialLayout = {
  productsPerPage: 20,
  themeColors: 'teal',
  logoText: 'AyuMedCare',
  announcementBar: '🚚 Free Express Delivery in Chennai on Orders above ₹2,000!',
  hiddenSections: [],
  navigationTabs: [
    { id: 'home', label: 'Home', collection: 'home' },
    { id: 'wheelchairs', label: 'Wheelchairs', collection: 'Wheelchairs' },
    { id: 'hospital_bed', label: 'Hospital Bed Collection', collection: 'Hospital Bed' },
    { id: 'walkers_stick', label: 'Walkers & Walkstick Collection', collection: 'Walkers & Walkstick' },
    { id: 'services', label: 'Care Services', collection: 'services' },
    { id: 'blog', label: 'Help & FAQs', collection: 'blog' },
    { id: 'userPortal', label: 'My Account', collection: 'userPortal' }
  ],
  sectionsOrder: ['hero', 'trust', 'collections', 'banner', 'featured', 'video', 'faq', 'blog', 'cta'],
  heroTitle: 'Caring for your family, right at home.',
  heroSubtitle: 'Buy premium medical equipment, mobility aids, clinical monitors and home-care consumables with same-day doorstep setup.',
  heroCTA: 'Browse Catalog',
  showBlogPreview: true,
  collectionsList: [
    { name: 'Hospital Beds & Mattresses', slug: 'hospital-beds-and-mattresses', image: '' },
    { name: 'Wheelchairs', slug: 'wheelchairs', image: '' },
    { name: 'Walkers & Walking Sticks', slug: 'walkers-and-walking-sticks', image: '' },
    { name: 'Health Monitors', slug: 'health-monitors', image: '' }
  ]
};


const getStorage = (key, fallback) => {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return fallback;
    const parsed = JSON.parse(saved);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) && typeof fallback === 'object' && !Array.isArray(fallback)) {
      return { ...fallback, ...parsed };
    }
    return parsed;
  } catch (err) {
    console.error(`Error reading ${key} from localStorage:`, err);
    return fallback;
  }
};

// Merge two lists of records by id; entries in `overrides` win. Newest first.
const mergeById = (base, overrides) => {
  const map = new Map();
  (Array.isArray(base) ? base : []).forEach(r => r && r.id && map.set(String(r.id), r));
  (Array.isArray(overrides) ? overrides : []).forEach(r => r && r.id && map.set(String(r.id), { ...map.get(String(r.id)), ...r }));
  return Array.from(map.values()).sort((a, b) =>
    String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || ''))
  );
};

// Settings fields that must never be in the public aeon_settings document.
// They live in healthcare_private/aeon_settings_secrets (Super Admin only).
const SECRET_FIELDS = ['razorpayKeySecret', 'paypalSecretKey', 'smsApiKey'];
const SECRETS_DOC = ['healthcare_private', 'aeon_settings_secrets'];

const stripSecrets = (settings) => {
  if (!settings || typeof settings !== 'object') return settings;
  const copy = { ...settings };
  SECRET_FIELDS.forEach(f => delete copy[f]);
  return copy;
};

const pickSecrets = (settings) => {
  const out = {};
  if (!settings || typeof settings !== 'object') return out;
  SECRET_FIELDS.forEach(f => {
    if (settings[f] !== undefined) out[f] = settings[f];
  });
  return out;
};

// Staff-only data that must not linger in a browser after sign-out
const STAFF_ONLY_KEYS = ['aeon_orders', 'aeon_customers', 'aeon_leads'];

// One-time cleanup of data cached by the old version (shared staff lists, fake admin session, staff data)
try {
  if (typeof localStorage !== 'undefined' && !localStorage.getItem('aeon_storage_v2')) {
    [...STAFF_ONLY_KEYS, 'aeon_approved_staff', 'aeon_pending_requests', 'aeon_admin_session', 'aeon_settings',
     'aeon_user_addresses', 'aeon_wishlist'] // old demo addresses / wishlist
      .forEach(k => localStorage.removeItem(k));
    sessionStorage.removeItem('aeon_admin_session');
    localStorage.setItem('aeon_storage_v2', '1');
  }
} catch (e) {
  console.warn('Storage cleanup skipped:', e);
}

const CATALOG_CACHE_KEY = 'aeon_catalog_v3';

// The old version cached a merged list that kept deleted products alive
try { localStorage.removeItem('aeon_products'); } catch { /* storage unavailable */ }

export const AppProvider = ({ children }) => {
  // Published products from the last visit show instantly; the Firestore listener then replaces them
  const [products, setProducts] = useState(() => getStorage(CATALOG_CACHE_KEY, []));
  const [productsLoaded, setProductsLoaded] = useState(() => products.length > 0);
  const [catalogSettled, setCatalogSettled] = useState(false); // the database has answered (or can't be reached)
  const storedProductsRef = useRef([]); // every stored product document, including duplicate copies
  const storeProducts = useMemo(() => products.filter(isPublished), [products]);
  // Orders, customers and leads are staff-only data: start empty, filled by the staff listeners after sign-in
  const [customers, setCustomers] = useState(() => getStorage('aeon_customers', []).map(cleanCustomer));
  const [orders, setOrders] = useState(() => getStorage('aeon_orders', []));
  const [discounts, setDiscounts] = useState(() => getStorage('aeon_discounts', initialDiscounts));
  const [faqs, setFaqs] = useState(() => getStorage('aeon_faqs', initialFAQs));
  const [blogs, setBlogs] = useState(() => getStorage('aeon_blogs', initialBlogs));
  const [leads, setLeads] = useState(() => getStorage('aeon_leads', []));
  // Guest addresses / wishlist / orders live on this device; signed-in customers use healthcare_customers/{uid}
  const [localAddresses, setLocalAddresses] = useState(() => getStorage('aeon_user_addresses', []));
  const [localWishlist, setLocalWishlist] = useState(() => getStorage('aeon_wishlist', []));
  const [localOrders, setLocalOrders] = useState(() => getStorage('aeon_my_orders', []));
  // ---------- Staff authentication: Firebase Auth + healthcare_staff/{email} ----------
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [staffRecord, setStaffRecord] = useState(null);
  const [staffRecordLoading, setStaffRecordLoading] = useState(false);
  const [staffList, setStaffList] = useState([]);

  const isStaff = !!(authUser?.emailVerified && staffRecord?.status === 'approved' && staffRecord?.role);
  const userRole = isStaff ? staffRecord.role : null;
  const isSuperAdmin = userRole === 'Super Admin';
  const approvedStaff = staffList.filter(s => s.status === 'approved');
  const pendingRequests = staffList.filter(s => s.status === 'pending');

  // ---------- Customer account (any signed-in user) ----------
  const [customerProfile, setCustomerProfile] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const userAddresses = authUser ? (customerProfile?.addresses || []) : localAddresses;
  const wishlist = authUser ? (customerProfile?.wishlist || []) : localWishlist;
  const myOrders = authUser ? customerOrders : localOrders;

  // Read by saveKey: only staff write shared Firestore documents (the rules enforce this too)
  const isStaffRef = useRef(false);
  isStaffRef.current = isStaff;

  const [storeSettings, setStoreSettings] = useState(() => withStoreName(stripSecrets(getStorage('aeon_settings', initialStoreSettings))));
  const [layoutSettled, setLayoutSettled] = useState(!db); // the database has answered
  const [layout, setLayout] = useState(() => withStoreName(getStorage('aeon_layout', initialLayout)));

  const [cart, setCart] = useState(() => getStorage('aeon_cart', []));

  const isInitialSyncDone = useRef(false);

  const saveLocally = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn(`LocalStorage save notice for ${key}:`, e);
    }
  };

  /**
   * Runs a database write and resolves to true once the server has accepted it. Otherwise tells the
   * person what went wrong and resolves to false, so screens only say "saved" when it is.
   */
  const confirmSaved = (write) => new Promise(resolve => {
    const slow = setTimeout(() => {
      showToast('Error: not saved yet. Check your internet connection and keep this page open.', 'error', 8000);
      resolve(false);
    }, 20000);
    (async () => write())().then(() => resolve(true), (err) => {
      console.error('Firestore save error:', err);
      const reason = err.code === 'permission-denied' ? 'your staff role is not allowed to change this'
        : /exceeds the maximum|too large|longer than/i.test(err.message) ? 'the pictures are too large; use fewer or smaller ones'
          : err.code === 'resource-exhausted' ? "the database's free daily limit is used up; try again tomorrow"
            : err.code || err.message;
      showToast(`Error: not saved, ${reason}.`, 'error', 8000);
      resolve(false);
    }).finally(() => clearTimeout(slow));
  });

  // Save to localStorage, and to Firestore when a staff member is signed in.
  // Storefront visitors never write shared documents (the security rules reject it anyway).
  // `fields`: save only these entries of the document, so changes other staff made meanwhile stay.
  const saveKey = (key, data, fields = null) => {
    const isSettings = key === 'aeon_settings';
    const publicData = isSettings ? stripSecrets(data) : data;
    saveLocally(key, publicData);
    if (!db || !isStaffRef.current) return Promise.resolve(true);

    return confirmSaved(async () => {
      const updatedAt = new Date().toISOString();
      const names = fields?.filter(f => !(isSettings && SECRET_FIELDS.includes(f)));
      const writes = [];
      if (!names) writes.push(setDoc(doc(db, 'healthcare_store', key), { data: publicData, updatedAt }));
      else if (names.length) {
        const changed = Object.fromEntries(names.map(f => [f, publicData[f]]));
        writes.push(setDoc(doc(db, 'healthcare_store', key), { data: changed, updatedAt }, { mergeFields: [...names.map(f => `data.${f}`), 'updatedAt'] }));
      }
      // Payment / SMS secrets go to the private, Super-Admin-only document
      const secrets = isSettings ? pickSecrets(fields ? Object.fromEntries(fields.map(f => [f, data[f]])) : data) : {};
      if (Object.keys(secrets).length) writes.push(setDoc(doc(db, ...SECRETS_DOC), { ...secrets, updatedAt }, { merge: true }));
      await Promise.all(writes);
    });
  };

  // What each shared document holds right now, so two changes in a row both count
  const latest = useRef({});
  latest.current = {
    aeon_orders: orders, aeon_customers: customers, aeon_discounts: discounts, aeon_faqs: faqs, aeon_blogs: blogs, aeon_leads: leads,
    aeon_settings: storeSettings, aeon_layout: layout, products
  };

  // Wrap a state setter so every change is also persisted (localStorage + Firestore).
  // The returned promise says whether it was saved.
  const persisted = (setter, key) => (updater) => {
    const next = typeof updater === 'function' ? updater(latest.current[key]) : updater;
    latest.current[key] = next;
    setter(next);
    return saveKey(key, next);
  };
  const setFaqsSaved = persisted(setFaqs, 'aeon_faqs');
  const setBlogsSaved = persisted(setBlogs, 'aeon_blogs');
  const setLeadsSaved = persisted(setLeads, 'aeon_leads');

  // Orders and callback requests that have their own document (older ones are only in a shared list)
  const orderDocIds = useRef(new Set());
  const leadDocIds = useRef(new Set());

  // ---------- Auth state: who is signed in, and their healthcare_staff record ----------
  useEffect(() => {
    if (!auth) {
      setAuthLoading(false);
      return;
    }
    let unsubStaffDoc = null;
    let lastIdentity = null;

    const unsubAuth = onIdTokenChanged(auth, (user) => {
      const identity = user ? `${user.uid}|${user.emailVerified}` : null;
      setAuthUser(user ? {
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
        displayName: user.displayName,
        providerId: user.providerData?.[0]?.providerId || null
      } : null);
      setAuthLoading(false);

      // Hourly token refreshes keep the same identity: don't resubscribe (avoids flashing the login screen)
      if (identity === lastIdentity) return;
      lastIdentity = identity;

      if (unsubStaffDoc) { unsubStaffDoc(); unsubStaffDoc = null; }
      setStaffRecord(null);

      if (user && user.email && user.emailVerified && db) {
        setStaffRecordLoading(true);
        unsubStaffDoc = onSnapshot(doc(db, 'healthcare_staff', user.email.toLowerCase()), (snap) => {
          setStaffRecord(snap.exists() ? { email: snap.id, ...snap.data() } : null);
          setStaffRecordLoading(false);
        }, (err) => {
          console.warn('Could not read staff record:', err);
          setStaffRecord(null);
          setStaffRecordLoading(false);
        });
      } else {
        setStaffRecordLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubStaffDoc) unsubStaffDoc();
    };
  }, []);

  // ---------- Public data listeners (catalog, content, layout, public settings) ----------
  useEffect(() => {
    if (!db) {
      isInitialSyncDone.current = true;
      return;
    }

    const unsubscribes = [];

    const syncDoc = (key, setter, fallbackData) => {
      const unsub = onSnapshot(doc(db, 'healthcare_store', key), (docSnap) => {
        if (docSnap.exists() && docSnap.data()?.data !== undefined) {
          const cloudData = docSnap.data().data;
          setter(cloudData);
          try {
            localStorage.setItem(key, JSON.stringify(key === 'aeon_settings' ? stripSecrets(cloudData) : cloudData));
          } catch (err) {}
        } else if (!docSnap.exists() && fallbackData) {
          // Document does not exist yet: show defaults; only staff may create it in Firestore
          setter(fallbackData);
          if (isStaffRef.current) {
            setDoc(doc(db, 'healthcare_store', key), { data: fallbackData, updatedAt: new Date().toISOString() }).catch((err) => {
              console.error(`Error initializing document ${key} in Firestore:`, err);
            });
          }
        }
      }, (err) => {
        console.warn(`Firestore snapshot sync error for ${key}:`, err);
        if (key === 'aeon_layout') setLayoutSettled(true);
      });
      unsubscribes.push(unsub);
    };

    syncDoc('aeon_discounts', setDiscounts, initialDiscounts);
    syncDoc('aeon_faqs', setFaqs, initialFAQs);
    syncDoc('aeon_blogs', setBlogs, initialBlogs);
    // Public settings: keep any secrets already loaded from the private document
    syncDoc('aeon_settings', (cloudSettings) => {
      setStoreSettings(prev => ({ ...withStoreName(stripSecrets(cloudSettings)), ...pickSecrets(prev) }));
    }, initialStoreSettings);
    syncDoc('aeon_layout', (cloudLayout) => { setLayout(withStoreName(cloudLayout)); setLayoutSettled(true); }, initialLayout);

    isInitialSyncDone.current = true;

    return () => {
      unsubscribes.forEach(unsub => unsub());
    };
  }, []);

  // ---------- Products (see src/catalog.js): staff load everything, shoppers the saved list plus changes ----------
  useEffect(() => {
    let cancelled = false;
    let unsub = () => {};
    const show = (list) => {
      setProducts(list);
      setProductsLoaded(true);
    };
    const settle = () => {
      if (cancelled) return;
      setProductsLoaded(true);
      setCatalogSettled(true);
    };
    const readDocs = (snap) => snap.docs.map(d => {
      const { changedAt: _changedAt, ...product } = d.data();
      return withProductBrand({ ...withoutCost(product), id: d.id });
    });
    const cache = (list) => {
      try { localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(list)); } catch (err) { console.warn('Catalogue not cached:', err); }
    };
    const listen = (source, onDocs) => {
      if (!db) return settle();
      unsub = onSnapshot(source(), (snap) => {
        // An empty answer from the local cache means "could not reach the server", not "nothing there"
        if (!(snap.empty && snap.metadata.fromCache)) onDocs(readDocs(snap));
        settle();
      }, (err) => {
        console.warn('Product sync error:', err);
        settle();
      });
    };

    // Only what changed since the last visit, on top of the list saved in this browser (see src/staffCatalog.js)
    const loadForStaff = async () => {
      const project = db?.app.options.projectId;
      const showStored = (stored) => {
        storedProductsRef.current = stored;
        show(deduplicateProducts(stored));
      };
      const read = (snap) => snap.docs.map(d => {
        const { changedAt, ...data } = d.data();
        return { id: d.id, data: withProductBrand(data), changedAt: changedAt?.toMillis?.() || 0, pending: d.metadata.hasPendingWrites };
      });
      let copy = await readCopy(project);
      if (cancelled) return;
      if (isUsable(copy)) {
        showStored(copy.products);
      } else {
        try {
          const all = await getDocsFromServer(collection(db, 'healthcare_products'));
          copy = applyDocs({ products: [], newest: 0, fullAt: Date.now() }, read(all), { keep: true });
        } catch (err) {
          console.warn('Product download error:', err);
          if (cancelled) return;
          showToast(err.code === 'resource-exhausted'
            ? "Error: the database's free daily limit is used up, so products can't be loaded. It resets in the early afternoon."
            : 'Error: products could not be loaded. Check your connection and refresh.', 'error', 10000);
          if (copy?.products?.length) showStored(copy.products); // more than a week old is better than nothing
          return settle();
        }
        if (cancelled) return;
        showStored(copy.products);
        saveCopy(project, copy);
      }
      unsub = onSnapshot(query(collection(db, 'healthcare_products'), where('changedAt', '>', changedSince(copy))), (snap) => {
        const docs = read(snap);
        showStored(applyDocs(copy, docs).products);
        if (!snap.metadata.fromCache && snap.docChanges().some(c => !c.doc.metadata.hasPendingWrites)) saveCopy(project, applyDocs(copy, docs, { keep: true }));
        settle();
      }, (err) => {
        console.warn('Product sync error:', err);
        settle();
      });
    };

    const loadForShopper = async () => {
      let saved = null;
      try {
        const res = await fetch('/catalog.json');
        const data = await res.json();
        if (data?.savedAt && data.products?.length) saved = data;
      } catch (err) {
        console.warn('Saved catalogue not available:', err);
      }
      if (cancelled) return;
      if (!saved) {
        // Costs one read per product, so only when the site was built without a saved list
        listen(() => query(collection(db, 'healthcare_products'), where('status', '==', PUBLISHED_STATUS)), (docs) => {
          const list = deduplicateProducts(docs);
          show(list);
          cache(list);
        });
        return;
      }
      show(saved.products);
      cache(saved.products);
      listen(() => query(collection(db, 'healthcare_products'), where('changedAt', '>', new Date(saved.savedAt))), (docs) => {
        const list = applyChanges(saved.products, docs);
        show(list);
        if (docs.length) cache(list);
      });
    };

    if (isStaff) loadForStaff();
    else loadForShopper();
    return () => {
      cancelled = true;
      unsub();
    };
  }, [isStaff]);

  // ---------- What products cost the store: a separate collection only catalogue staff can read ----------
  const [productCosts, setProductCosts] = useState({});
  const seesCosts = isSuperAdmin || userRole === 'Store/Catalog Manager';
  useEffect(() => {
    if (!db || !seesCosts) return;
    let moved = false;
    const unsub = onSnapshot(collection(db, 'healthcare_product_costs'), (snap) => {
      const costs = Object.fromEntries(snap.docs.map(d => [d.id, d.data().costPrice]));
      setProductCosts(costs);
      if (moved || snap.metadata.fromCache) return;
      moved = true;
      moveCostsOutOfPublicProducts(costs).catch(err => console.error('Could not move cost prices out of the public products:', err));
    }, (err) => console.warn('Cost price sync warning:', err));
    return () => { unsub(); setProductCosts({}); };
  }, [seesCosts]);

  // Costs used to be stored on the public product documents. Each batch saves the private copy and
  // removes the public one together, so a refused write loses nothing.
  const moveCostsOutOfPublicProducts = async (saved) => {
    const { docs } = await getDocs(query(collection(db, 'healthcare_products'), where('costPrice', '>=', 0)));
    for (let i = 0; i < docs.length; i += 200) {
      const batch = writeBatch(db);
      docs.slice(i, i + 200).forEach(d => {
        const { costPrice } = d.data();
        if (costPrice > 0 && saved[d.id] === undefined) batch.set(doc(db, 'healthcare_product_costs', d.id), { costPrice });
        batch.update(d.ref, { costPrice: deleteField() });
      });
      await batch.commit();
    }
  };

  const saveCost = (id, costPrice) => {
    if (!db || !(Number(costPrice) > 0)) return;
    setDoc(doc(db, 'healthcare_product_costs', String(id)), { costPrice: Number(costPrice) }).catch(err => {
      console.error(`Error saving the cost price of ${id}:`, err);
    });
  };

  // ---------- Customer profile and own orders (readable only by that customer, see firestore.rules) ----------
  useEffect(() => {
    if (!db || !authUser?.uid) {
      setCustomerProfile(null);
      setCustomerOrders([]);
      return;
    }
    const uid = authUser.uid;
    const unsubProfile = onSnapshot(doc(db, 'healthcare_customers', uid), (snap) => {
      setCustomerProfile(snap.exists() ? snap.data() : null);
    }, (err) => console.warn('Customer profile sync warning:', err));

    const unsubOrders = onSnapshot(query(collection(db, 'healthcare_orders'), where('customerUid', '==', uid)), (querySnap) => {
      const list = [];
      querySnap.forEach((d) => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
      setCustomerOrders(list);
    }, (err) => console.warn('Customer orders sync warning:', err));

    return () => { unsubProfile(); unsubOrders(); };
  }, [authUser?.uid]);

  // Create the profile on first sign-in, carrying over this device's guest addresses and wishlist
  const ensureCustomerProfile = async (extra = {}) => {
    const user = auth?.currentUser;
    if (!db || !user) return;
    const ref = doc(db, 'healthcare_customers', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) return;
    await setDoc(ref, {
      name: extra.name || user.displayName || '',
      email: (user.email || '').toLowerCase(),
      phone: extra.phone || '',
      addresses: localAddresses.slice(0, 10),
      wishlist: localWishlist.slice(0, 200),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
  };

  // Update one field of the signed-in customer's profile, or the guest copy on this device
  const updateCustomerField = (field, compute) => {
    if (authUser?.uid && db) {
      const current = field === 'addresses' ? (customerProfile?.addresses || []) : field === 'wishlist' ? (customerProfile?.wishlist || []) : customerProfile?.[field];
      const next = compute(current);
      setCustomerProfile(prev => ({ ...(prev || {}), [field]: next }));
      setDoc(doc(db, 'healthcare_customers', authUser.uid), { [field]: next, updatedAt: new Date().toISOString() }, { merge: true })
        .catch(err => {
          console.error(`Could not save ${field}:`, err);
          showToast(`Error: could not save your ${field}. Please try again.`, 'error');
        });
      return;
    }
    if (field === 'addresses') {
      setLocalAddresses(prev => {
        const next = compute(prev);
        try { localStorage.setItem('aeon_user_addresses', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    } else if (field === 'wishlist') {
      setLocalWishlist(prev => {
        const next = compute(prev);
        try { localStorage.setItem('aeon_wishlist', JSON.stringify(next)); } catch (e) {}
        return next;
      });
    }
  };

  const updateCustomerProfile = (fields) => {
    if (!authUser?.uid || !db) return Promise.resolve();
    const clean = {};
    if (fields.name !== undefined) clean.name = String(fields.name).trim().substring(0, 100);
    if (fields.phone !== undefined) clean.phone = String(fields.phone).trim().substring(0, 20);
    setCustomerProfile(prev => ({ ...(prev || {}), ...clean }));
    return setDoc(doc(db, 'healthcare_customers', authUser.uid), { ...clean, updatedAt: new Date().toISOString() }, { merge: true });
  };

  // ---------- Staff-only data listeners (orders, customers, leads, secrets, staff list) ----------
  useEffect(() => {
    if (!db || !isStaff) return;

    const seesCustomers = canOpen('orders', userRole);
    const unsubscribes = [];
    const cloudOrders = { current: [] };
    const cloudLeads = { current: [] };

    const syncStaffDoc = (key, apply) => {
      unsubscribes.push(onSnapshot(doc(db, 'healthcare_store', key), (snap) => {
        if (snap.exists() && snap.data()?.data !== undefined) apply(snap.data().data);
      }, (err) => console.warn(`Firestore staff sync error for ${key}:`, err)));
    };

    const syncCollection = (name, holder, setter, cacheKey, ids) => {
      unsubscribes.push(onSnapshot(collection(db, name), (querySnap) => {
        const list = [];
        querySnap.forEach((docSnap) => list.push({ id: docSnap.id, ...docSnap.data() }));
        holder.current = list;
        ids.current = new Set(list.map(r => r.id));
        if (list.length > 0) {
          setter(prev => {
            const merged = mergeById(prev, list);
            try { localStorage.setItem(cacheKey, JSON.stringify(merged)); } catch (e) {}
            return merged;
          });
        }
      }, (err) => console.warn(`Firestore ${name} sync warning:`, err)));
    };

    if (seesCustomers) {
    syncStaffDoc('aeon_customers', (data) => {
      const list = (Array.isArray(data) ? data : []).map(cleanCustomer);
      setCustomers(list);
      try { localStorage.setItem('aeon_customers', JSON.stringify(list)); } catch (e) {}
    });

    // Orders: the legacy array document plus one document per order (each order doc wins)
    syncStaffDoc('aeon_orders', (data) => setOrders(mergeById(data, cloudOrders.current)));
    syncCollection('healthcare_orders', cloudOrders, setOrders, 'aeon_orders', orderDocIds);

    // Leads: the legacy array document plus one document per storefront callback request
    syncStaffDoc('aeon_leads', (data) => setLeads(mergeById(data, cloudLeads.current)));
    syncCollection('healthcare_leads', cloudLeads, setLeads, 'aeon_leads', leadDocIds);
    }

    if (isSuperAdmin) {
      // Staff accounts and access requests
      unsubscribes.push(onSnapshot(collection(db, 'healthcare_staff'), (querySnap) => {
        const list = [];
        querySnap.forEach((docSnap) => list.push({ email: docSnap.id, ...docSnap.data() }));
        setStaffList(list);
      }, (err) => console.warn('Firestore staff list sync warning:', err)));

      // Payment / SMS secrets
      unsubscribes.push(onSnapshot(doc(db, ...SECRETS_DOC), (snap) => {
        if (snap.exists()) setStoreSettings(prev => ({ ...prev, ...pickSecrets(snap.data()) }));
      }, (err) => console.warn('Firestore private settings sync warning:', err)));

      // One-time migration: move secrets out of the public settings document if they are still there
      (async () => {
        try {
          const publicRef = doc(db, 'healthcare_store', 'aeon_settings');
          const publicSnap = await getDoc(publicRef);
          const publicSettings = publicSnap.exists() ? publicSnap.data()?.data : null;
          const leaked = pickSecrets(publicSettings);
          if (Object.keys(leaked).length === 0) return;

          const privateRef = doc(db, ...SECRETS_DOC);
          const privateSnap = await getDoc(privateRef);
          const existing = privateSnap.exists() ? pickSecrets(privateSnap.data()) : {};
          await setDoc(privateRef, { ...leaked, ...existing, updatedAt: new Date().toISOString() }, { merge: true });
          await setDoc(publicRef, { data: stripSecrets(publicSettings), updatedAt: new Date().toISOString() });
          console.info('Moved payment/SMS secrets out of the public settings document.');
        } catch (err) {
          console.error('Secret migration failed:', err);
        }
      })();
    }

    return () => {
      unsubscribes.forEach(unsub => unsub());
    };
  }, [isStaff, isSuperAdmin, userRole]);

  // On sign-out, drop staff-only data from memory and from this browser
  const wasStaffRef = useRef(false);
  useEffect(() => {
    if (wasStaffRef.current && !isStaff) {
      STAFF_ONLY_KEYS.forEach(k => { try { localStorage.removeItem(k); } catch (e) {} });
      setOrders([]);
      setCustomers([]);
      setLeads([]);
      setStaffList([]);
      setStoreSettings(prev => stripSecrets(prev));
      clearCopies();
    }
    wasStaffRef.current = isStaff;
  }, [isStaff]);

  // Keep cart strictly in local browser storage
  useEffect(() => {
    try {
      localStorage.setItem('aeon_cart', JSON.stringify(cart));
    } catch (e) {}
  }, [cart]);

  // ---------- Staff account management ----------
  const signOutStaff = () => signOut(auth).catch(err => console.error('Sign-out failed:', err));

  // The signed-in (verified) user asks for admin access; a Super Admin approves it
  const requestStaffAccess = async () => {
    const email = auth?.currentUser?.email?.toLowerCase();
    if (!email || !db) throw new Error('Sign in first.');
    await setDoc(doc(db, 'healthcare_staff', email), {
      email,
      status: 'pending',
      requestedAt: new Date().toISOString()
    });
  };

  const approveStaffRequest = (email, assignedRole = 'Store/Catalog Manager') => {
    const norm = String(email || '').toLowerCase().trim();
    if (!norm || !db) return;
    const existing = staffList.find(s => s.email === norm);
    setDoc(doc(db, 'healthcare_staff', norm), {
      email: norm,
      role: assignedRole,
      status: 'approved',
      addedAt: existing?.addedAt || new Date().toISOString(),
      approvedBy: authUser?.email || null
    }, { merge: true })
      .then(() => showToast(`${norm} approved as ${assignedRole}.`))
      .catch(err => showToast(`Error: could not approve ${norm} (${err.code || err.message}).`, 'error'));
  };

  const rejectStaffRequest = (email) => {
    const norm = String(email || '').toLowerCase().trim();
    if (!norm || !db) return;
    deleteDoc(doc(db, 'healthcare_staff', norm))
      .catch(err => showToast(`Error: could not reject ${norm} (${err.code || err.message}).`, 'error'));
  };

  const removeApprovedStaff = (email) => {
    const norm = String(email || '').toLowerCase().trim();
    if (!norm || !db) return;
    if (norm === authUser?.email?.toLowerCase()) {
      showToast('Error: you cannot revoke your own access.', 'error');
      return;
    }
    deleteDoc(doc(db, 'healthcare_staff', norm))
      .then(() => showToast(`Access revoked for ${norm}.`))
      .catch(err => showToast(`Error: could not revoke ${norm} (${err.code || err.message}).`, 'error'));
  };

  /** Save some layout fields. Resolves to true once they are saved. */
  const updateLayout = (newLayout) => {
    const changes = changedFields(latest.current.aeon_layout, newLayout);
    if (!Object.keys(changes).length) return Promise.resolve(true);
    const updated = { ...latest.current.aeon_layout, ...changes };
    latest.current.aeon_layout = updated;
    setLayout(updated);
    return saveKey('aeon_layout', updated, Object.keys(changes));
  };

  /** Save some settings, and the footer, logo or headline text that shows them. Resolves to true once saved. */
  const updateStoreSettings = async (newSettings) => {
    const before = latest.current.aeon_settings;
    const changes = changedFields(before, newSettings);
    if (!Object.keys(changes).length) return true;
    const updated = { ...before, ...changes };
    latest.current.aeon_settings = updated;
    setStoreSettings(updated);
    if (!await saveKey('aeon_settings', updated, Object.keys(changes))) return false;
    return updateLayout(layoutFromSettings(before, updated, latest.current.aeon_layout));
  };

  // Cart actions with unique cartItemId support
  const getCartItemId = (item) => {
    if (!item) return '';
    if (item.cartItemId) return item.cartItemId;
    const type = item.type || 'buy';
    const variant = item.variant ? String(item.variant).replace(/\s+/g, '_') : 'std';
    return `${item.id}_${type}_${variant}`;
  };

  const addToCart = (product, qty = product.qty || 1, options = {}) => {
    trackItems('add_to_cart', [{ ...product, qty }]);
    setCart(prev => {
      const type = options.type || product.type || 'buy';
      const variant = product.variant || options.variant || null;
      const targetCartItemId = `${product.id}_${type}_${variant ? String(variant).replace(/\s+/g, '_') : 'std'}`;

      const existingIndex = prev.findIndex(i => (i.cartItemId || getCartItemId(i)) === targetCartItemId);
      if (existingIndex > -1) {
        return prev.map((item, idx) => idx === existingIndex ? { ...item, qty: item.qty + qty } : item);
      }

      const newCartItem = {
        ...product,
        cartItemId: targetCartItemId,
        qty,
        type,
        variant,
        rentDuration: options.rentDuration || product.rentDuration || null
      };
      return [...prev, newCartItem];
    });
  };

  const removeFromCart = (cartItemIdOrId) => {
    trackItems('remove_from_cart', cart.filter(i => (i.cartItemId || getCartItemId(i)) === cartItemIdOrId || i.id === cartItemIdOrId));
    setCart(prev => prev.filter(i => (i.cartItemId || getCartItemId(i)) !== cartItemIdOrId && i.id !== cartItemIdOrId));
  };

  const updateCartQty = (cartItemIdOrId, qty) => {
    setCart(prev => prev.map(i => {
      const currentKey = i.cartItemId || getCartItemId(i);
      if (currentKey === cartItemIdOrId || i.id === cartItemIdOrId) {
        return { ...i, qty: Math.max(1, qty) };
      }
      return i;
    }));
  };

  const clearCart = () => setCart([]);

  const addBlog = (blogData) => setBlogsSaved(prev => [{ id: `b-${Date.now()}`, date: new Date().toISOString().split('T')[0], ...blogData }, ...prev]);
  const deleteBlog = (id) => setBlogsSaved(prev => prev.filter(b => b.id !== id));

  const addFAQ = (faqData) => setFaqsSaved(prev => [...prev, { id: `f-${Date.now()}`, ...faqData }]);
  const deleteFAQ = (id) => setFaqsSaved(prev => prev.filter(f => f.id !== id));

  // Discount actions (coupon code is the unique key)
  const addDiscount = (discData) => {
    const code = String(discData.code || '').toUpperCase().trim();
    if (!code) return false;
    if (discounts.some(d => String(d.code).toUpperCase() === code)) return false;
    const newDiscount = {
      id: `d-${Date.now()}`,
      code,
      discountType: discData.discountType || discData.type || 'percentage',
      value: Number(discData.value) || 0,
      minOrder: Number(discData.minOrder) || 0,
      limit: Number(discData.limit) || 0,
      usageCount: 0,
      active: discData.active ?? discData.isActive ?? true
    };
    return changeDiscounts(list => [newDiscount, ...list]);
  };

  const changeDiscounts = (change) => changeList('aeon_discounts', change, initialDiscounts);
  const isDiscount = (codeOrId) => (d) => d.code === codeOrId || (d.id && d.id === codeOrId);
  const toggleDiscountActive = (codeOrId) => changeDiscounts(list => list.map(d => (isDiscount(codeOrId)(d) ? { ...d, active: !(d.active ?? d.isActive ?? false) } : d)));
  const deleteDiscount = (codeOrId) => changeDiscounts(list => list.filter(d => !isDiscount(codeOrId)(d)));

  /**
   * Change a shared list as it is on the server right now: online orders update the customers and the
   * coupons too. Resolves to true once saved.
   */
  const changeList = (key, change, fallback = []) => {
    if (!db || !isStaffRef.current) return Promise.resolve(false);
    const ref = doc(db, 'healthcare_store', key);
    return confirmSaved(() => runTransaction(db, async (tx) => {
      const stored = (await tx.get(ref)).data()?.data;
      tx.set(ref, { data: change(Array.isArray(stored) ? stored : fallback), updatedAt: new Date().toISOString() });
    }));
  };
  const changeCustomers = (change) => changeList('aeon_customers', change);
  const saveCustomer = (details) => changeCustomers(list => withCustomer(list, details));

  /**
   * An order staff enter themselves (phone or walk-in). Resolves to { id, stockUpdated }, or null if it
   * wasn't saved. The server then takes its stock; without the server functions, staff must do that.
   */
  const createOrder = async (orderData) => {
    // Time-based ID: unique across devices (a count-based ID collides when two people save at once)
    const id = `AC-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const order = {
      ...orderData,
      id,
      source: 'admin',
      date: istDate(),
      createdAt: new Date().toISOString(),
      timeline: [{ time: istStamp(), text: `Order entered by ${authUser?.email || 'staff'}.` }]
    };
    if (!await confirmSaved(() => setDoc(doc(db, 'healthcare_orders', id), order))) return null;
    try {
      await callFunction('confirmManualOrder', { orderId: id });
      return { id, stockUpdated: true };
    } catch (err) {
      console.warn('Stock not updated for a manual order:', err);
      await changeCustomers(list => withOrder(list, order));
      return { id, stockUpdated: false };
    }
  };

  // Keep a copy of an order the server just placed, so "My Account" on this device can show it.
  // Local only: the order itself was already saved by the placeOrder Cloud Function.
  const recordPlacedOrder = (order) => {
    if (!order?.id) return;
    setLocalOrders(prev => {
      const updated = [order, ...prev.filter(o => o.id !== order.id)].slice(0, 50);
      try { localStorage.setItem('aeon_my_orders', JSON.stringify(updated)); } catch (e) {}
      return updated;
    });
  };

  /**
   * Change some fields of one order and add a line to its history. Only those are written, so what the
   * server or a colleague changed meanwhile stays. Resolves to true once saved.
   */
  const patchOrder = (orderId, changes, note) => {
    const order = latest.current.aeon_orders.find(o => o.id === orderId);
    if (!db || !order) return Promise.resolve(false);
    const line = { time: istStamp(), text: note };
    // Orders from before each had its own document are copied into one, whole
    const fields = orderDocIds.current.has(orderId)
      ? { ...changes, timeline: arrayUnion(line) }
      : { ...order, ...changes, timeline: [...(order.timeline || []), line] };
    return confirmSaved(() => setDoc(doc(db, 'healthcare_orders', String(orderId)), fields, { merge: true }));
  };

  const STATUS_NOTES = { shipped: 'Marked as shipped.', fulfilled: 'Marked as delivered.', cancelled: 'Order cancelled.' };
  const PICKUP_NOTES = { shipped: 'Marked as ready to collect.', fulfilled: 'Marked as collected.' };
  const updateOrderStatus = (orderId, status) => patchOrder(orderId, { status }, (isPickup(latest.current.aeon_orders?.find(o => o.id === orderId)) && PICKUP_NOTES[status]) || STATUS_NOTES[status] || `Status changed to ${status}.`);

  // Courier details shown in the "Shipped" WhatsApp message
  const updateOrderShipping = (orderId, { courierName = '', trackingNumber = '', trackingUrl = '' }) => {
    const clean = (v, max) => String(v || '').trim().substring(0, max);
    const url = clean(trackingUrl, 500);
    return patchOrder(orderId, {
      courierName: clean(courierName, 80),
      trackingNumber: clean(trackingNumber, 80),
      trackingUrl: /^https?:\/\//i.test(url) ? url : ''
    }, `Courier details updated: ${clean(courierName, 80) || '—'} ${clean(trackingNumber, 80)}`.trim());
  };

  // Record that staff opened a WhatsApp message for the customer
  const logOrderMessage = (orderId, label) => patchOrder(orderId, {}, `WhatsApp message opened: ${label}`);

  /** Cash or a UPI transfer has arrived. */
  const markOrderPaid = (orderId) => patchOrder(orderId, { paymentStatus: 'paid', paidAt: new Date().toISOString() }, `Payment received, recorded by ${authUser?.email || 'staff'}.`);

  /** Money staff returned themselves (cash or UPI). `amount` in rupees. */
  const recordManualRefund = (order, amount) => {
    const refundedPaise = (Number(order.refundedPaise) || 0) + Math.round(amount * 100);
    return patchOrder(order.id, {
      refundedPaise,
      paymentStatus: refundedPaise >= Math.round((Number(order.total) || 0) * 100) ? 'refunded' : 'partially_refunded'
    }, `Refund of ₹${amount.toLocaleString('en-IN')} given by hand, recorded by ${authUser?.email || 'staff'}.`);
  };

  /** Move a callback request on: new, contacted or closed. */
  const updateLeadStatus = (leadId, status) => {
    const lead = latest.current.aeon_leads.find(l => l.id === leadId);
    if (!db || !lead) return Promise.resolve(false);
    if (leadDocIds.current.has(leadId)) return confirmSaved(() => setDoc(doc(db, 'healthcare_leads', leadId), { status }, { merge: true }));
    return setLeadsSaved(list => list.filter(l => !leadDocIds.current.has(l.id)).map(l => (l.id === leadId ? { ...l, status } : l)));
  };

  // Product CRUD & Batch Import Actions (Individual Documents in healthcare_products Firestore Collection)
  // Every write sets changedAt (see src/catalog.js), at most 400 products per batch.
  const writeProducts = (writes) => {
    if (!db || !writes.length) return Promise.resolve(true);
    return confirmSaved(async () => {
      for (let i = 0; i < writes.length; i += 400) {
        const batch = writeBatch(db);
        writes.slice(i, i + 400).forEach(({ id, merge = true, ...fields }) => {
          batch.set(doc(db, 'healthcare_products', String(id)), { ...withoutCost(fields), changedAt: serverTimestamp() }, { merge });
        });
        await batch.commit();
      }
    });
  };
  const showProducts = (list) => {
    latest.current.products = list;
    setProducts(list);
  };
  const newProductId = () => `p_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // These resolve to true once the products are saved

  const addProduct = (prodData) => {
    const newProduct = { ...prodData, id: prodData.id || newProductId() };
    showProducts([newProduct, ...latest.current.products.filter(p => p.id !== newProduct.id)]);
    return writeProducts([{ ...newProduct, merge: false }]);
  };

  /** Change some fields of some products: [{ id, ...fields }]. Only those products and fields are written. */
  const updateProducts = (changes) => {
    const byId = new Map(changes.map(c => [String(c.id), c]));
    showProducts(latest.current.products.map(p => (byId.has(String(p.id)) ? { ...p, ...byId.get(String(p.id)) } : p)));
    return writeProducts(changes);
  };
  const updateProduct = (change) => updateProducts([change]);

  const deleteProduct = (id) => {
    const prodId = String(id);
    showProducts(latest.current.products.filter(p => String(p.id) !== prodId));
    // Marked, not removed: shoppers have to be told it is gone (see src/catalog.js).
    // Duplicate copies too, otherwise the product would come back.
    return writeProducts(allCopyIds(storedProductsRef.current, prodId).map(copyId => ({ id: copyId, deleted: true, status: 'Archived' })));
  };

  /** Set stock and the backorder choice from a CSV, and nothing else. Resolves to how many products changed, or null if they weren't saved. */
  const updateStockFromImport = async (rows) => {
    const byHandle = new Map(rows.filter(r => r.handle).map(r => [String(r.handle).toLowerCase().trim(), r]));
    const changes = latest.current.products.flatMap(p => {
      const row = byHandle.get(String(p.handle || '').toLowerCase().trim());
      return row && row.stock !== undefined && row.inventoryPolicy && (p.stock !== row.stock || p.inventoryPolicy !== row.inventoryPolicy)
        ? [{ id: p.id, stock: row.stock, inventoryPolicy: row.inventoryPolicy }] : [];
    });
    return await updateProducts(changes) ? changes.length : null;
  };

  const importProducts = (newProductsList) => {
    const list = [...latest.current.products];
    const toWrite = newProductsList.map(newProd => {
      const same = (field) => (p) => p[field] && newProd[field] && String(p[field]).toLowerCase() === String(newProd[field]).toLowerCase();
      const byHandle = list.findIndex(same('handle'));
      const index = byHandle >= 0 ? byHandle : list.findIndex(same('sku'));
      // A product already in the shop keeps its web address and everything the file doesn't mention
      const product = index >= 0 ? { ...newProd, id: list[index].id, handle: list[index].handle || newProd.handle } : { ...newProductFromCsv(newProd), id: newProductId() };
      // Files don't say which sizes are sold out, so that stays as it was
      if (index >= 0 && product.options) product.options = product.options.map(o => ({ ...o, soldOut: !!list[index].options?.find(x => x.name === o.name)?.soldOut }));
      // A file without sizes can't change the prices of a product that has them
      if (index >= 0 && !product.options && hasOptions(list[index])) { delete product.price; delete product.mrp; }
      if (index >= 0) list[index] = { ...list[index], ...product };
      else list.unshift(product);
      return product;
    });
    showProducts(list);
    toWrite.forEach(p => saveCost(p.id, p.costPrice));
    return writeProducts(toWrite);
  };

  // Wishlist actions
  const toggleWishlist = (productId) => {
    updateCustomerField('wishlist', (prev = []) =>
      prev.includes(productId) ? prev.filter(id => id !== productId) : [...prev, productId].slice(-200));
  };

  // Address Book actions (max 10 per customer)
  const addUserAddress = (newAddr) => {
    updateCustomerField('addresses', (prev = []) => {
      const addrWithId = { ...newAddr, id: `addr_${Date.now()}`, isDefault: prev.length === 0 || !!newAddr.isDefault };
      const base = addrWithId.isDefault ? prev.map(a => ({ ...a, isDefault: false })) : prev;
      return [...base, addrWithId].slice(-10);
    });
  };

  const updateUserAddress = (updatedAddr) => {
    updateCustomerField('addresses', (prev = []) => prev.map(a => {
      if (a.id === updatedAddr.id) return updatedAddr;
      return updatedAddr.isDefault ? { ...a, isDefault: false } : a;
    }));
  };

  const deleteUserAddress = (id) => {
    updateCustomerField('addresses', (prev = []) => {
      const updated = prev.filter(a => a.id !== id);
      if (updated.length > 0 && !updated.some(a => a.isDefault)) updated[0] = { ...updated[0], isDefault: true };
      return updated;
    });
  };

  // Lead / Service callback submission
  /** Saves an enquiry for staff. Rejects if it wasn't saved, so the form can say so. */
  const submitLead = async (payload) => {
    const newLead = {
      id: `l_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: String(payload.name || '').trim().substring(0, 200),
      phone: String(payload.phone || '').trim().substring(0, 30),
      pincode: String(payload.pincode || '600089'),
      need: String(payload.need || 'General Inquiry'),
      date: istDate(),
      status: 'new'
    };
    // Each storefront lead is its own document (visitors may create, only staff may read)
    if (!db) throw new Error('No database connection');
    let timer;
    // Offline, a save waits forever instead of failing
    const tooLong = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Saving took too long')), 15000); });
    try {
      await Promise.race([setDoc(doc(db, 'healthcare_leads', newLead.id), newLead), tooLong]);
      track('generate_lead', { method: 'Callback request' });
    } catch (err) {
      console.error('Firestore save error for lead:', err);
      throw err;
    } finally {
      clearTimeout(timer);
    }
    return newLead;
  };

  // CSV Export utility
  const exportToCSV = (filename, dataArray) => {
    if (!Array.isArray(dataArray) || dataArray.length === 0) return;
    const headers = [...new Set(dataArray.flatMap(row => Object.keys(row).filter(k => row[k] === null || typeof row[k] !== 'object')))];
    const csvRows = [];
    csvRows.push(headers.join(','));
    for (const row of dataArray) {
      const values = headers.map(header => {
        const val = row[header];
        // Customers type some of this: a leading = + - @ would run as a formula in Excel
        const text = val === null || val === undefined || typeof val === 'object' ? '' : String(val);
        const safe = typeof val === 'string' && /^[=+\-@\t]/.test(text) && !/^[+-]?[\d\s]+$/.test(text) ? `'${text}` : text;
        const escaped = safe.replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }
    const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `${filename}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Modern Toast & Custom Confirmation Modal System
  const [toasts, setToasts] = useState([]);
  const [confirmModal, setConfirmModal] = useState(null);

  const showToast = (message, type = 'success', duration = 3500) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message: String(message), type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
  };

  const showConfirm = (title, message, onConfirm, confirmText = 'Confirm', cancelText = 'Cancel') => {
    setConfirmModal({
      title,
      message,
      onConfirm: () => {
        setConfirmModal(null);
        onConfirm?.();
      },
      onCancel: () => setConfirmModal(null),
      confirmText,
      cancelText
    });
  };

  // Override browser native window.alert globally for modern UI/UX
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.alert = (msg) => {
        const msgStr = String(msg || '');
        const isError = msgStr.toLowerCase().includes('error') || msgStr.toLowerCase().includes('fail') || msgStr.toLowerCase().includes('required') || msgStr.toLowerCase().includes('only jpg');
        showToast(msgStr, isError ? 'error' : 'success');
      };
    }
  }, []);

  return (
    <AppContext.Provider value={{
      products, setProducts, addProduct, updateProduct, updateProducts, deleteProduct, importProducts, updateStockFromImport, productCosts, storeProducts, productsLoaded, catalogSettled,
      customers, saveCustomer,
      orders, createOrder, recordPlacedOrder, updateOrderStatus, markOrderPaid, recordManualRefund,
      discounts, addDiscount, toggleDiscountActive, deleteDiscount,
      faqs, setFaqs: setFaqsSaved, addFAQ, deleteFAQ,
      blogs, setBlogs: setBlogsSaved, addBlog, deleteBlog,
      storeSettings, setStoreSettings, updateStoreSettings,
      layout, layoutSettled, setLayout, updateLayout,
      cart, addToCart, removeFromCart, updateCartQty, clearCart,
      updateOrderShipping, logOrderMessage,
      leads, submitLead, updateLeadStatus,
      userAddresses, addUserAddress, updateUserAddress, deleteUserAddress,
      customerProfile, myOrders, ensureCustomerProfile, updateCustomerProfile,
      wishlist, toggleWishlist, exportToCSV,
      authUser, authLoading, staffRecord, staffRecordLoading, isStaff, isSuperAdmin, userRole, signOutStaff,
      approvedStaff, pendingRequests, requestStaffAccess, approveStaffRequest, rejectStaffRequest, removeApprovedStaff,
      showToast, showConfirm
    }}>
      {children}
      <ToastContainer toasts={toasts} setToasts={setToasts} />
      <ConfirmModal confirmModal={confirmModal} setConfirmModal={setConfirmModal} />
    </AppContext.Provider>
  );
};

/* ================= SLEEK TOAST NOTIFICATION CONTAINER ================= */
function ToastContainer({ toasts, setToasts }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <div style={{
      position: 'fixed',
      top: '1.25rem',
      right: '1.25rem',
      zIndex: 999999,
      display: 'flex',
      flexDirection: 'column',
      gap: '0.75rem',
      pointerEvents: 'none',
      maxWidth: '420px',
      width: 'calc(100% - 2.5rem)'
    }}>
      {toasts.map(toast => {
        const isError = toast.type === 'error';
        const isInfo = toast.type === 'info';
        const borderColor = isError ? '#ef4444' : (isInfo ? '#3b82f6' : '#10b981');

        return (
          <div
            key={toast.id}
            className="animate-slide-in-right"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.85rem',
              backgroundColor: '#ffffff',
              color: '#1e293b',
              padding: '0.85rem 1.15rem',
              borderRadius: '10px',
              borderLeft: `4px solid ${borderColor}`,
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
              position: 'relative',
              overflow: 'hidden'
            }}
          >
            <div style={{ flexShrink: 0, marginTop: '2px' }}>
              {isError ? (
                <AlertTriangle size={20} style={{ color: '#ef4444' }} />
              ) : isInfo ? (
                <Info size={20} style={{ color: '#3b82f6' }} />
              ) : (
                <CheckCircle2 size={20} style={{ color: '#10b981' }} />
              )}
            </div>

            <div style={{ flex: 1 }}>
              <h5 style={{ fontSize: '0.825rem', fontWeight: '800', margin: '0 0 2px 0', color: '#0f172a' }}>
                {isError ? 'Action Required' : isInfo ? 'Notice' : 'Success'}
              </h5>
              <p style={{ fontSize: '0.8rem', margin: 0, color: '#475569', lineHeight: '1.4', fontWeight: '500' }}>
                {toast.message}
              </p>
            </div>

            <button
              onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#94a3b8',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: '4px'
              }}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* ================= MODERN CONFIRMATION DIALOG MODAL ================= */
function ConfirmModal({ confirmModal, setConfirmModal }) {
  if (!confirmModal) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(15, 23, 42, 0.65)',
      backdropFilter: 'blur(4px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 999999,
      padding: '1rem'
    }}
    onClick={() => confirmModal.onCancel?.()}
    >
      <div
        style={{
          width: '420px',
          maxWidth: '100%',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          padding: '1.75rem',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{
          width: '52px',
          height: '52px',
          borderRadius: '50%',
          backgroundColor: '#fef2f2',
          color: '#ef4444',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1rem'
        }}>
          <AlertTriangle size={26} />
        </div>

        <h3 style={{ fontSize: '1.1rem', fontWeight: '800', color: '#0f172a', marginBottom: '0.5rem' }}>
          {confirmModal.title || 'Confirm Action'}
        </h3>

        <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: '1.5', marginBottom: '1.5rem' }}>
          {confirmModal.message}
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', width: '100%' }}>
          <button
            type="button"
            className="btn btn-outline"
            style={{ flex: 1, padding: '0.6rem 1rem', fontSize: '0.85rem' }}
            onClick={() => confirmModal.onCancel?.()}
          >
            {confirmModal.cancelText || 'Cancel'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ flex: 1, padding: '0.6rem 1rem', fontSize: '0.85rem', backgroundColor: '#ef4444', borderColor: '#dc2626' }}
            onClick={() => confirmModal.onConfirm?.()}
          >
            {confirmModal.confirmText || 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
}
