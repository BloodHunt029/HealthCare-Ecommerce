import React, { useState, useContext, lazy, Suspense } from 'react';
import { AppProvider, AppContext } from './context/AppContext';
import Navbar from './components/Storefront/Navbar';
import Home from './components/Storefront/Home';
import Catalog from './components/Storefront/Catalog';
import PDP from './components/Storefront/PDP';
import { CartDrawer, Checkout } from './components/Storefront/CartCheckout';
import Services from './components/Storefront/Services';
import HelpPage from './components/Storefront/HelpPage';
import UserPortal from './components/Storefront/UserPortal';
import SEOManager from './components/Storefront/SEOManager';
import HelpButton from './components/Storefront/HelpButton';
import VisitCounter from './components/Storefront/VisitCounter';
import OrderTracking from './components/Storefront/OrderTracking';
import LegalPage from './components/Storefront/LegalPage';
import Footer from './components/Storefront/Footer';
import CustomPage, { NotFound } from './components/Storefront/CustomPage';
import { fontHref, siteValue, themeOf } from './design';
import ComparePanel from './components/Storefront/ComparePanel';
import QuickView from './components/Storefront/QuickView';
import { ProductGridLoading, ProductPageLoading } from './components/Storefront/ProductCard';
import { parsePath, pathFor, findProductBySlug, findCategoryBySlug } from './routing';

// Admin pages load on demand, so shoppers never download them
import RoleAccessWrapper from './components/Admin/RoleAccessWrapper';
import { SCREEN_ROLES } from './adminAccess';
import { adminPath, adminScreen, unsaved } from './adminRoutes';

import { Eye, Monitor, Smartphone, ExternalLink } from 'lucide-react';

const Dashboard = lazy(() => import('./components/Admin/Dashboard'));
const Orders = lazy(() => import('./components/Admin/Orders'));
const Products = lazy(() => import('./components/Admin/Products'));
const Inventory = lazy(() => import('./components/Admin/Inventory'));
const AdminFrame = lazy(() => import('./components/Admin/AdminFrame'));
const Customers = lazy(() => import('./components/Admin/Customers'));
const OnlineStore = lazy(() => import('./components/Admin/OnlineStore'));
const Leads = lazy(() => import('./components/Admin/Leads'));
const Discounts = lazy(() => import('./components/Admin/Discounts'));
const StoreSettings = lazy(() => import('./components/Admin/StoreSettings'));
const ContentCMS = lazy(() => import('./components/Admin/ContentCMS'));
const CollectionsManager = lazy(() => import('./components/Admin/CollectionsManager'));
const PreviewFrame = lazy(() => import('./components/Admin/PreviewFrame'));
const AdminLogin = lazy(() => import('./components/Admin/AdminLogin'));

const AdminLoading = () => (
  <div role="status" style={{ padding: '4rem 2rem', textAlign: 'center', color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Loading…</div>
);

function AppContent() {
  const { layout, storeSettings, userRole, showConfirm, storeProducts: products, catalogSettled, authUser, authLoading, staffRecordLoading, isStaff, signOutStaff } = useContext(AppContext);
  
  // Live Storefront Preview Modal State
  const [showLivePreviewModal, setShowLivePreviewModal] = useState(false);
  const [previewDeviceMode, setPreviewDeviceMode] = useState('desktop'); // desktop | mobile
  
  // Navigation states (detect /admin route from URL)
  const [viewMode, setViewModeState] = useState(() => {
    if (typeof window !== 'undefined' && window.location.pathname.toLowerCase().startsWith('/admin')) {
      return 'admin';
    }
    return 'storefront';
  });

  const setViewMode = (mode) => {
    setViewModeState(mode);
    // Entering the admin pushes /admin; returning to the store is written by the URL sync effect below
    if (mode === 'admin' && typeof window !== 'undefined' && !window.location.pathname.toLowerCase().startsWith('/admin')) {
      window.history.pushState(null, '', adminPath(admin.screen));
    }
  };

  // Which admin screen is open, and what it starts with (e.g. { orderId }). `visit` makes a list screen start again.
  const [admin, setAdmin] = useState(() => ({ screen: adminScreen(window.location.pathname), start: null, visit: 0 }));
  const activeAdminTab = admin.screen;
  const showAdmin = (screen, start = null, { addToHistory = true } = {}) => {
    unsaved.current = false;
    setAdmin(now => ({ screen, start, visit: now.visit + (start || ['orders', 'products', 'customers'].includes(screen) ? 1 : 0) }));
    if (addToHistory && window.location.pathname !== adminPath(screen)) window.history.pushState(null, '', adminPath(screen));
  };
  const askFirst = (action) => (unsaved.current
    ? showConfirm('Leave without saving?', 'What you changed on this page has not been saved.', () => { unsaved.current = false; action(); }, 'Leave', 'Stay')
    : action());
  const openAdmin = (screen, start) => askFirst(() => showAdmin(screen, start));

  React.useEffect(() => {
    const warn = (e) => { if (unsaved.current) e.preventDefault(); };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  // Admin access comes from Firebase Auth + an approved healthcare_staff record (enforced by firestore.rules)
  const isCheckingStaff = authLoading || (authUser?.emailVerified && staffRecordLoading);

  const handleAdminSignOut = () => {
    signOutStaff();
    showAdmin('dashboard');
  };

  // ---------- Storefront URL routing (see src/routing.js) ----------
  // The URL is parsed once on load and on back/forward; after that, view state is the source of
  // truth and the URL is rewritten from it.
  const initialRoute = React.useMemo(() => (typeof window === 'undefined' ? { tab: 'home' } : parsePath(window.location.pathname)), []);
  const [activeTab, setActiveTab] = useState(initialRoute.tab); // home | catalog | services | blog | faq | userPortal | checkout | track | legal | notfound
  const [trackOrderId, setTrackOrderId] = useState(initialRoute.orderId || '');
  const [legalPage, setLegalPage] = useState(initialRoute.legalPage || null);
  const [pageSlug, setPageSlug] = useState(initialRoute.pageSlug || null); // a page staff made
  // Slugs from the URL that can't be resolved until products / collections have loaded
  const [pendingProductSlug, setPendingProductSlug] = useState(initialRoute.productSlug || null);
  const [pendingCollectionSlug, setPendingCollectionSlug] = useState(initialRoute.collectionSlug || null);
  const [currentCategory, setCurrentCategory] = useState('All');
  const navModeRef = React.useRef('replace'); // 'replace' for URL-driven changes, 'push' for clicks
  
  const [selectedProductId, setSelectedProductId] = useState(null);

  // Show a collection from the URL: Catalog reads window.__pendingCategory when it mounts and
  // listens for selectCategory when already mounted
  const showCategory = (name) => {
    window.__pendingCategory = name;
    setCurrentCategory(name);
    window.dispatchEvent(new CustomEvent('selectCategory', { detail: name }));
  };

  const applyRoute = (route) => {
    setActiveTab(route.tab);
    setTrackOrderId(route.orderId || '');
    setLegalPage(route.legalPage || null);
    setPageSlug(route.pageSlug || null);
    setPendingProductSlug(null);
    setPendingCollectionSlug(null);
    if (route.tab !== 'catalog') return;
    if (route.productSlug) {
      const product = findProductBySlug(products, route.productSlug);
      if (product) setSelectedProductId(product.id);
      else setPendingProductSlug(route.productSlug);
      return;
    }
    setSelectedProductId(null);
    if (route.collectionSlug) {
      const name = findCategoryBySlug(route.collectionSlug, products, layout);
      if (name) showCategory(name);
      else setPendingCollectionSlug(route.collectionSlug);
    } else {
      showCategory('All');
    }
  };

  /** Navigate to a storefront path, e.g. from footer links. */
  const navigateTo = (path) => {
    navModeRef.current = 'push';
    applyRoute(parsePath(path));
  };
  // Links staff chose (see SiteLink.jsx)
  React.useEffect(() => {
    const follow = (e) => navigateTo(e.detail);
    window.addEventListener('navigateTo', follow);
    return () => window.removeEventListener('navigateTo', follow);
  });

  // Resolve the URL on first load
  React.useEffect(() => {
    if (initialRoute.tab === 'catalog') applyRoute(initialRoute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back / forward buttons
  React.useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname.toLowerCase().startsWith('/admin')) {
        setViewModeState('admin');
        const screen = adminScreen(window.location.pathname);
        if (screen === admin.screen) return;
        if (unsaved.current) window.history.pushState(null, '', adminPath(admin.screen)); // stay here until they decide
        askFirst(() => showAdmin(screen));
        return;
      }
      setViewModeState('storefront');
      navModeRef.current = 'replace';
      applyRoute(parsePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  });

  // Products and collections load from Firestore after the first render: resolve pending slugs
  // as data arrives, and give up (404) if they still don't match once the database has answered
  React.useEffect(() => {
    if (pendingProductSlug) {
      const product = findProductBySlug(products, pendingProductSlug);
      if (product) {
        setSelectedProductId(product.id);
        setPendingProductSlug(null);
      }
    }
    if (pendingCollectionSlug) {
      const name = findCategoryBySlug(pendingCollectionSlug, products, layout);
      if (name) {
        showCategory(name);
        setPendingCollectionSlug(null);
      }
    }
  }, [products, layout, pendingProductSlug, pendingCollectionSlug]);

  React.useEffect(() => {
    if (!pendingProductSlug && !pendingCollectionSlug) return;
    const timer = setTimeout(() => {
      setPendingProductSlug(null);
      setPendingCollectionSlug(null);
      setActiveTab('notfound');
    }, catalogSettled ? 1000 : 20000);
    return () => clearTimeout(timer);
  }, [pendingProductSlug, pendingCollectionSlug, catalogSettled]);

  // Track which collection is showing
  React.useEffect(() => {
    const handle = (e) => setCurrentCategory(e.detail || 'All');
    window.addEventListener('selectCategory', handle);
    window.addEventListener('catalogCategoryChanged', handle);
    return () => {
      window.removeEventListener('selectCategory', handle);
      window.removeEventListener('catalogCategoryChanged', handle);
    };
  }, []);

  // Write the URL from the view state
  React.useEffect(() => {
    if (viewMode !== 'storefront' || pendingProductSlug || pendingCollectionSlug) return;
    const product = selectedProductId ? products.find(p => p.id === selectedProductId) : null;
    if (selectedProductId && !product) return; // taken off sale while open: keep the address
    const path = pathFor({ tab: activeTab, product, productId: selectedProductId, category: currentCategory, layout, orderId: trackOrderId, legalPage, pageSlug });
    const mode = navModeRef.current;
    navModeRef.current = 'push';
    if (!path || path === window.location.pathname) return;
    if (mode === 'replace') {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
      window.scrollTo(0, 0);
    }
  }, [viewMode, activeTab, selectedProductId, currentCategory, trackOrderId, legalPage, pageSlug, products, layout, pendingProductSlug, pendingCollectionSlug]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Listen for openLivePreviewModal event from anywhere in Admin
  React.useEffect(() => {
    const handleOpenPreview = () => setShowLivePreviewModal(true);
    window.addEventListener('openLivePreviewModal', handleOpenPreview);
    return () => window.removeEventListener('openLivePreviewModal', handleOpenPreview);
  }, []);

  React.useEffect(() => {
    const open = () => setIsCartOpen(true);
    window.addEventListener('openCart', open);
    return () => window.removeEventListener('openCart', open);
  }, []);

  // Larger text and buttons for shoppers (see index.css); the admin keeps its compact size
  React.useEffect(() => {
    document.documentElement.classList.toggle('storefront', viewMode === 'storefront');
  }, [viewMode]);

  // Global listener for selectProduct custom event (dispatched from search dropdown or custom links)
  React.useEffect(() => {
    const handleSelectProduct = (e) => {
      if (e && e.detail) {
        setSelectedProductId(e.detail);
        setActiveTab('catalog');
      }
    };
    window.addEventListener('selectProduct', handleSelectProduct);
    return () => window.removeEventListener('selectProduct', handleSelectProduct);
  }, []);

  // Colours, letters and corners from the layout. The admin only follows the ready-made colour.
  const theme = themeOf(layout);
  const themeClass = `app-container ${theme.className}`;

  const toggleCartOpen = () => setIsCartOpen(!isCartOpen);

  return (
    <div className={themeClass} style={viewMode === 'storefront' ? theme.style : undefined}>
      {viewMode === 'storefront' && fontHref(layout.fontName) && <link rel="stylesheet" href={fontHref(layout.fontName)} />}
      
      {viewMode === 'storefront' ? (
        /* ================= STOREFRONT MODE ================= */
        <>
          <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
          <SEOManager activeTab={activeTab} selectedProductId={selectedProductId} legalPage={legalPage} pageSlug={pageSlug} ready={!pendingProductSlug && !pendingCollectionSlug} />
          <VisitCounter activeTab={activeTab} ready={!pendingProductSlug && !pendingCollectionSlug}
            product={activeTab === 'catalog' && selectedProductId ? products.find(p => p.id === selectedProductId) : null}
            page={[activeTab, activeTab === 'catalog' && (selectedProductId || currentCategory), legalPage, pageSlug].join('|')} />
          <Navbar 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            setSelectedProductId={setSelectedProductId}
            toggleCartOpen={toggleCartOpen}
            pageSlug={pageSlug}
            legalPage={legalPage}
          />
          
          <CartDrawer 
            isOpen={isCartOpen} 
            toggleCartOpen={toggleCartOpen} 
            setActiveTab={setActiveTab}
            setSelectedProductId={setSelectedProductId}
          />

          <main id="main" tabIndex={-1} style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            {activeTab === 'home' && (
              <Home 
                setActiveTab={setActiveTab} 
                setSelectedProductId={setSelectedProductId} 
              />
            )}
            
            {activeTab === 'catalog' && (
              (pendingProductSlug || pendingCollectionSlug) && !selectedProductId ? (
                pendingProductSlug ? <ProductPageLoading /> : <div className="catalog-container"><ProductGridLoading /></div>
              ) : selectedProductId ? (
                <PDP 
                  productId={selectedProductId} 
                  setSelectedProductId={setSelectedProductId} 
                  setActiveTab={setActiveTab} 
                />
              ) : (
                <Catalog 
                  selectedProductId={selectedProductId} 
                  setSelectedProductId={setSelectedProductId} 
                />
              )
            )}

            {activeTab === 'services' && <Services />}
            
            {(activeTab === 'blog' || activeTab === 'faq') && <HelpPage key={activeTab} onNavigate={navigateTo} />}
            
            {activeTab === 'userPortal' && (
              <UserPortal 
                setSelectedProductId={setSelectedProductId}
                setActiveTab={setActiveTab}
                toggleCartOpen={toggleCartOpen}
                onNavigate={navigateTo}
              />
            )}

            {activeTab === 'checkout' && <Checkout setActiveTab={setActiveTab} onNavigate={navigateTo} />}

            {activeTab === 'track' && (
              <OrderTracking
                initialOrderId={trackOrderId}
                onOrderIdChange={(id) => { navModeRef.current = 'replace'; setTrackOrderId(id); }}
              />
            )}

            {activeTab === 'legal' && <LegalPage page={legalPage} onNavigate={navigateTo} />}

            {activeTab === 'page' && <CustomPage slug={pageSlug} onProduct={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} />}

            {activeTab === 'notfound' && <NotFound />}
          </main>

          {(activeTab === 'home' || (activeTab === 'catalog' && !selectedProductId)) && (
            <ComparePanel onOpen={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} />
          )}
          <QuickView onOpen={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} onCheckout={() => setActiveTab('checkout')} />

          {siteValue(layout, 'showHelpButton') && <HelpButton product={activeTab === 'catalog' && selectedProductId ? products.find(p => p.id === selectedProductId) : null} />}

          <Footer onStaff={() => setViewMode('admin')} />
        </>
      ) : (
        /* ================= ADMIN BACK-OFFICE MODE ================= */
        isCheckingStaff ? (
          <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', color: '#94a3b8', fontSize: '0.9rem' }}>
            Checking staff access…
          </div>
        ) : !isStaff ? (
          <>
            <div className="system-banner" style={{ backgroundColor: '#1e293b', borderBottom: '1px solid #475569' }}>
              <div className="mode-indicator">
                <span style={{ display: 'inline-block', backgroundColor: 'hsl(var(--primary))', color: 'white', borderRadius: '4px', padding: '2px 4px', fontWeight: 'bold', fontSize: '0.7rem' }}>ADMIN AUTH</span>
                <span>{layout?.logoText || storeSettings?.storeName || 'Health Care'} Control Panel Staff Login</span>
              </div>
              <button 
                className="btn btn-primary" 
                style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px' }}
                onClick={() => setViewMode('storefront')}
              >
                ← Return to Storefront
              </button>
            </div>
            <Suspense fallback={<AdminLoading />}>
              <AdminLogin />
            </Suspense>
          </>
        ) : (
          <>
            <Suspense fallback={<AdminLoading />}>
              <AdminFrame screen={activeAdminTab} onOpen={openAdmin} onPreview={() => setShowLivePreviewModal(true)} onStore={() => askFirst(() => setViewMode('storefront'))} onSignOut={() => askFirst(handleAdminSignOut)}>
                <Suspense fallback={<AdminLoading />}>
                  {activeAdminTab === 'dashboard' ? <Dashboard onOpen={openAdmin} /> : (
                    <RoleAccessWrapper allowedRoles={SCREEN_ROLES[activeAdminTab] || []} currentRole={userRole}>
                      {activeAdminTab === 'orders' && <Orders key={admin.visit} startWith={admin.start} />}
                      {activeAdminTab === 'leads' && <Leads />}
                      {activeAdminTab === 'customers' && <Customers key={admin.visit} startWith={admin.start} onOpen={openAdmin} />}
                      {activeAdminTab === 'products' && <Products key={admin.visit} startWith={admin.start} />}
                      {activeAdminTab === 'inventory' && <Inventory key={admin.visit} startWith={admin.start} onOpen={openAdmin} />}
                      {activeAdminTab === 'collections' && <CollectionsManager />}
                      {activeAdminTab === 'discounts' && <Discounts />}
                      {activeAdminTab === 'content' && <ContentCMS setActiveAdminTab={openAdmin} />}
                      {activeAdminTab === 'storefront' && <OnlineStore setActiveAdminTab={openAdmin} />}
                      {activeAdminTab === 'settings' && <StoreSettings />}
                    </RoleAccessWrapper>
                  )}
                </Suspense>
              </AdminFrame>
            </Suspense>
          </>
        )
      )}

      {/* ================= LIVE STOREFRONT PREVIEW MODAL ================= */}
      {showLivePreviewModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.85)',
          zIndex: 99999,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        }}>
          {/* Preview Header Controls Bar */}
          <div style={{
            backgroundColor: '#1e293b',
            borderBottom: '1px solid #334155',
            padding: '0.65rem 1.5rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: 'white'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: '800', fontSize: '0.95rem' }}>
                <Eye size={18} style={{ color: '#60a5fa' }} />
                <span>Live Storefront Preview</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>| The website as shoppers see it now</span>
            </div>

            {/* Device Viewport Toggles */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#0f172a', padding: '3px', borderRadius: '6px', border: '1px solid #334155' }}>
              <button
                type="button"
                onClick={() => setPreviewDeviceMode('desktop')}
                style={{
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: previewDeviceMode === 'desktop' ? '#2563eb' : 'transparent',
                  color: previewDeviceMode === 'desktop' ? 'white' : '#94a3b8',
                  display: 'flex', alignItems: 'center', gap: '0.35rem'
                }}
              >
                <Monitor size={14} /> Desktop (Full)
              </button>
              <button
                type="button"
                onClick={() => setPreviewDeviceMode('mobile')}
                style={{
                  padding: '4px 12px',
                  fontSize: '0.75rem',
                  fontWeight: '700',
                  borderRadius: '4px',
                  border: 'none',
                  cursor: 'pointer',
                  backgroundColor: previewDeviceMode === 'mobile' ? '#2563eb' : 'transparent',
                  color: previewDeviceMode === 'mobile' ? 'white' : '#94a3b8',
                  display: 'flex', alignItems: 'center', gap: '0.35rem'
                }}
              >
                <Smartphone size={14} /> Mobile (390px)
              </button>
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                style={{ padding: '0.35rem 0.85rem', fontSize: '0.75rem', color: 'white', borderColor: '#475569', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                onClick={() => window.open(window.location.origin, '_blank')}
              >
                <ExternalLink size={14} /> Open in New Tab
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ padding: '0.35rem 1rem', fontSize: '0.75rem' }}
                onClick={() => setShowLivePreviewModal(false)}
              >
                ✕ Close Preview
              </button>
            </div>
          </div>

          <div className={`design-preview ${previewDeviceMode === 'mobile' ? 'phone' : ''}`}>
            <Suspense fallback={<AdminLoading />}>
              <PreviewFrame width={previewDeviceMode === 'mobile' ? 390 : 1366} src="/" />
            </Suspense>
          </div>
        </div>
      )}

    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught runtime error:", error, errorInfo);
  }

  handleReset = () => {
    localStorage.clear();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          height: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f8fafc',
          color: '#1e293b',
          fontFamily: 'system-ui, sans-serif',
          padding: '2rem',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🩺</div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.5rem' }}>AyuMedCare Health Storefront</h1>
          <p style={{ color: '#64748b', fontSize: '0.95rem', maxWidth: '500px', marginBottom: '1rem', lineHeight: '1.5' }}>
            We encountered a cached layout error. Clicking reset will restore standard store defaults and reload the page cleanly.
          </p>

          {this.state.error?.message && (
            <div style={{ fontSize: '0.75rem', color: '#ef4444', backgroundColor: '#fef2f2', padding: '0.5rem 1rem', borderRadius: '6px', marginBottom: '1.5rem', fontFamily: 'monospace' }}>
              Error: {this.state.error.message}
            </div>
          )}

          <button 
            onClick={this.handleReset}
            style={{
              padding: '0.75rem 2rem',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              border: 'none',
              borderRadius: '8px',
              fontWeight: '700',
              fontSize: '0.9rem',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)'
            }}
          >
            🔄 Reset App Cache & Reload Store
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ErrorBoundary>
  );
}
