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
import OrderTracking from './components/Storefront/OrderTracking';
import LegalPage from './components/Storefront/LegalPage';
import ComparePanel from './components/Storefront/ComparePanel';
import { ProductGridLoading, ProductPageLoading } from './components/Storefront/ProductCard';
import { parsePath, pathFor, findProductBySlug, findCategoryBySlug, LEGAL_PAGES } from './routing';

// Admin pages load on demand, so shoppers never download them
import RoleAccessWrapper from './components/Admin/RoleAccessWrapper';
import { SCREEN_ROLES, canOpen } from './adminAccess';

import { ShieldCheck, LayoutDashboard, ShoppingBag, FolderHeart, Users, TicketPercent, Award, BookOpen, Settings, LogOut, Eye, Monitor, Smartphone, ExternalLink, LayoutGrid, PhoneCall } from 'lucide-react';

const Dashboard = lazy(() => import('./components/Admin/Dashboard'));
const Orders = lazy(() => import('./components/Admin/Orders'));
const Products = lazy(() => import('./components/Admin/Products'));
const Customers = lazy(() => import('./components/Admin/Customers'));
const OnlineStore = lazy(() => import('./components/Admin/OnlineStore'));
const Leads = lazy(() => import('./components/Admin/Leads'));
const Discounts = lazy(() => import('./components/Admin/Discounts'));
const StoreSettings = lazy(() => import('./components/Admin/StoreSettings'));
const ContentCMS = lazy(() => import('./components/Admin/ContentCMS'));
const CollectionsManager = lazy(() => import('./components/Admin/CollectionsManager'));
const AdminLogin = lazy(() => import('./components/Admin/AdminLogin'));

const AdminLoading = () => (
  <div role="status" style={{ padding: '4rem 2rem', textAlign: 'center', color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Loading…</div>
);

function AppContent() {
  const { layout, storeSettings, userRole, orders, leads, storeProducts: products, catalogSettled, authUser, authLoading, staffRecordLoading, isStaff, signOutStaff } = useContext(AppContext);
  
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
      window.history.pushState(null, '', '/admin');
    }
  };

  // Admin access comes from Firebase Auth + an approved healthcare_staff record (enforced by firestore.rules)
  const isCheckingStaff = authLoading || (authUser?.emailVerified && staffRecordLoading);

  const handleAdminSignOut = () => {
    signOutStaff();
    setActiveAdminTab('dashboard');
  };

  // ---------- Storefront URL routing (see src/routing.js) ----------
  // The URL is parsed once on load and on back/forward; after that, view state is the source of
  // truth and the URL is rewritten from it.
  const initialRoute = React.useMemo(() => (typeof window === 'undefined' ? { tab: 'home' } : parsePath(window.location.pathname)), []);
  const [activeTab, setActiveTab] = useState(initialRoute.tab); // home | catalog | services | blog | faq | userPortal | checkout | track | legal | notfound
  const [trackOrderId, setTrackOrderId] = useState(initialRoute.orderId || '');
  const [legalPage, setLegalPage] = useState(initialRoute.legalPage || null);
  // Slugs from the URL that can't be resolved until products / collections have loaded
  const [pendingProductSlug, setPendingProductSlug] = useState(initialRoute.productSlug || null);
  const [pendingCollectionSlug, setPendingCollectionSlug] = useState(initialRoute.collectionSlug || null);
  const [currentCategory, setCurrentCategory] = useState('All');
  const navModeRef = React.useRef('replace'); // 'replace' for URL-driven changes, 'push' for clicks
  const [activeAdminTab, setActiveAdminTab] = useState('dashboard'); // dashboard | orders | products | customers | marketing | discounts | storefront | roles
  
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
  const linkTo = (path) => ({
    href: path,
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault();
      navigateTo(path);
    }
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
    const path = pathFor({ tab: activeTab, product, productId: selectedProductId, category: currentCategory, layout, orderId: trackOrderId, legalPage });
    const mode = navModeRef.current;
    navModeRef.current = 'push';
    if (!path || path === window.location.pathname) return;
    if (mode === 'replace') {
      window.history.replaceState(null, '', path);
    } else {
      window.history.pushState(null, '', path);
      window.scrollTo(0, 0);
    }
  }, [viewMode, activeTab, selectedProductId, currentCategory, trackOrderId, legalPage, products, layout, pendingProductSlug, pendingCollectionSlug]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [newOrder, setNewOrder] = useState(null); // { customer }: open Orders on a new order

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

  // Apply theme classes from layout
  const themeClass = `app-container theme-${layout.themeColors || 'teal'} product-list-${layout.productListColor || 'white'}`;

  const toggleCartOpen = () => setIsCartOpen(!isCartOpen);

  return (
    <div className={themeClass}>
      
      {viewMode === 'storefront' ? (
        /* ================= STOREFRONT MODE ================= */
        <>
          <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Skip to main content</a>
          <SEOManager activeTab={activeTab} selectedProductId={selectedProductId} legalPage={legalPage} />
          <Navbar 
            activeTab={activeTab} 
            setActiveTab={setActiveTab} 
            setSelectedProductId={setSelectedProductId}
            setViewMode={setViewMode} 
            toggleCartOpen={toggleCartOpen} 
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

            {activeTab === 'notfound' && (
              <div style={{ maxWidth: '640px', margin: '0 auto', padding: '4rem 1.5rem', textAlign: 'center', flex: 1 }}>
                <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>Page not found</h1>
                <p style={{ color: 'hsl(var(--text-muted))', marginBottom: '1.5rem' }}>
                  The page you're looking for doesn't exist or has moved.
                </p>
                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <a className="btn btn-primary" {...linkTo('/')}>Go to home page</a>
                  <a className="btn btn-outline" {...linkTo('/collections/all')}>Browse all products</a>
                </div>
              </div>
            )}
          </main>

          {(activeTab === 'home' || (activeTab === 'catalog' && !selectedProductId)) && (
            <ComparePanel onOpen={(id) => { setSelectedProductId(id); setActiveTab('catalog'); }} />
          )}

          <HelpButton product={activeTab === 'catalog' && selectedProductId ? products.find(p => p.id === selectedProductId) : null} />

          {/* Storefront Footer */}
          {!layout?.hiddenSections?.includes('footer') && (
            <footer style={{ 
              backgroundColor: '#0f172a', 
              color: '#94a3b8', 
              padding: `${layout.sectionSizes?.footer?.paddingY !== undefined ? layout.sectionSizes.footer.paddingY : 48}px 1.5rem`, 
              borderTop: '1px solid hsl(var(--border))' 
            }}>
              <div style={{ 
                maxWidth: layout.sectionSizes?.footer?.isFullWidth ? '100%' : `${layout.sectionSizes?.footer?.width || 1280}px`, 
                margin: '0 auto', 
                display: 'grid', 
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
                gap: '2rem' 
              }}>
                <div>
                  <h4 style={{ color: 'white', marginBottom: '1rem', fontSize: '1.2rem' }}>{layout?.logoText || storeSettings?.storeName || 'AyuMedCare'}</h4>
                  <p style={{ fontSize: '0.85rem', lineHeight: '1.6' }}>{layout?.footerText || storeSettings?.slogan || 'Trusted home patient care support, mobility aids, clinical diagnostic devices sales and supply hub in Chennai.'}</p>
                </div>
                <div>
                  <h4 style={{ color: 'white', marginBottom: '1rem', fontSize: '1rem' }}>{layout?.footerSupportTitle || 'Support Hub'}</h4>
                  <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.85rem' }}>
                    <li><a {...linkTo('/track')}>Track Your Order</a></li>
                    <li><a {...linkTo('/blog')}>FAQ Helpdesk</a></li>
                    <li><a {...linkTo('/services')}>Request Home Setup</a></li>
                    {Object.entries(LEGAL_PAGES).map(([key, title]) => (
                      <li key={key}><a {...linkTo(`/pages/${key}`)}>{title}</a></li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 style={{ color: 'white', marginBottom: '1rem', fontSize: '1rem' }}>{layout?.footerContactTitle || 'Contact Info'}</h4>
                  <p style={{ fontSize: '0.85rem', lineHeight: '1.6', whitespace: 'pre-line' }}>
                    {layout?.footerContactAddress || (storeSettings?.addressLine1 ? `${storeSettings.storeName}\n${storeSettings.addressLine1}, ${storeSettings.addressLine2 ? storeSettings.addressLine2 + ', ' : ''}${storeSettings.city}, ${storeSettings.state} - ${storeSettings.pincode}` : 'AyuMedCare, Besant Nagar, Chennai, TN 600090')}<br/>
                    Helpline: {layout?.footerContactPhone || storeSettings?.storePhone || '+91 93425 63200'}<br/>
                    Email: {layout?.footerContactEmail || storeSettings?.storeEmail || 'support@aeoncare.in'}
                  </p>
                </div>
              </div>
              <div style={{ maxWidth: layout.sectionSizes?.footer?.isFullWidth ? '100%' : `${layout.sectionSizes?.footer?.width || 1280}px`, margin: '2rem auto 0', borderTop: '1px solid #1e293b', paddingTop: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', fontSize: '0.75rem' }}>
                <span>{layout.footerCopyrightText || '© 2026 AyuMedCare. All rights reserved.'}</span>
                <a 
                  href="/admin" 
                  onClick={(e) => { e.preventDefault(); setViewMode('admin'); }} 
                  style={{ color: '#475569', textDecoration: 'none', transition: 'color 0.2s ease', cursor: 'pointer' }}
                  onMouseOver={(e) => e.currentTarget.style.color = '#94a3b8'}
                  onMouseOut={(e) => e.currentTarget.style.color = '#475569'}
                >
                  Staff Portal
                </a>
              </div>
            </footer>
          )}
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
            {/* Admin Mode Top Header */}
            <div className="system-banner admin-banner" style={{ backgroundColor: '#1e293b', borderBottom: '1px solid #475569' }}>
              <div className="mode-indicator">
                <span style={{ display: 'inline-block', backgroundColor: 'hsl(var(--primary))', color: 'white', borderRadius: '4px', padding: '2px 4px', fontWeight: 'bold', fontSize: '0.7rem' }}>ADMIN</span>
                <span>{layout?.logoText || storeSettings?.storeName || 'Health Care'} Control Panel</span>
              </div>
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <span style={{ color: '#cbd5e1', fontSize: '0.78rem' }}>
                  Signed in: <strong style={{ color: '#60a5fa' }}>{authUser?.email}</strong> ({userRole})
                </span>
                <button 
                  className="btn btn-outline" 
                  style={{ 
                    padding: '0.2rem 0.65rem', 
                    fontSize: '0.75rem', 
                    borderRadius: '4px', 
                    backgroundColor: '#2563eb', 
                    color: '#ffffff', 
                    borderColor: '#1d4ed8', 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '0.35rem',
                    fontWeight: '700'
                  }}
                  onClick={() => setShowLivePreviewModal(true)}
                  title="Open real-time interactive preview of the storefront"
                >
                  <Eye size={14} /> Live Store Preview
                </button>
                <button 
                  className="btn btn-secondary" 
                  style={{ padding: '0.2rem 0.65rem', fontSize: '0.75rem', borderRadius: '4px', display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                  onClick={handleAdminSignOut}
                  title="Sign out of Admin Session"
                >
                  <LogOut size={12} /> Sign Out
                </button>
                <button 
                  className="btn btn-primary" 
                  style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '4px' }}
                  onClick={() => setViewMode('storefront')}
                >
                  ← Return to Storefront
                </button>
              </div>
            </div>

          <div className="admin-layout">
            {/* Sidebar */}
            <aside className="admin-sidebar animate-fade-in">
              <div style={{ padding: '0 0.5rem 1rem', borderBottom: '1px solid hsl(var(--border))', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <ShieldCheck size={20} style={{ color: 'hsl(var(--primary))' }} />
                <span style={{ fontWeight: '800', fontSize: '1rem' }}>{layout?.logoText || storeSettings?.storeName || 'Health Care'} Admin Suite</span>
              </div>

              {[
                { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
                { id: 'orders', label: 'Orders', icon: ShoppingBag, count: orders.length },
                { id: 'leads', label: 'Callbacks', icon: PhoneCall, count: leads.filter(l => (l.status || 'new') === 'new').length },
                { id: 'customers', label: 'Customers', icon: Users },
                { id: 'products', label: 'Products', icon: FolderHeart },
                { id: 'collections', label: 'Collections', icon: LayoutGrid },
                { id: 'discounts', label: 'Discounts', icon: TicketPercent },
                { id: 'content', label: 'Content', icon: BookOpen },
                { id: 'storefront', label: 'Online Store', icon: Award },
                { id: 'settings', label: 'Settings', icon: Settings }
              ].filter(screen => canOpen(screen.id, userRole)).map(({ id, label, icon: Icon, count }) => (
                <button
                  key={id}
                  className={`admin-sidebar-link ${activeAdminTab === id ? 'active' : ''}`}
                  aria-current={activeAdminTab === id ? 'page' : undefined}
                  onClick={() => setActiveAdminTab(id)}
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  {count > 0 && <span style={{ marginLeft: 'auto', backgroundColor: '#cbd5e1', color: '#1e293b', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '10px', fontWeight: '700' }}>{count}</span>}
                </button>
              ))}
            </aside>

            {/* Inner Content Grid */}
            <main className="admin-content">
              <Suspense fallback={<AdminLoading />}>
                  {activeAdminTab === 'dashboard' && <Dashboard setActiveAdminTab={setActiveAdminTab} />}
                  
                  {activeAdminTab !== 'dashboard' && (
                    <RoleAccessWrapper allowedRoles={SCREEN_ROLES[activeAdminTab] || []} currentRole={userRole}>
                      {activeAdminTab === 'orders' && <Orders startWith={newOrder} onStarted={() => setNewOrder(null)} />}
                      {activeAdminTab === 'leads' && <Leads />}
                      {activeAdminTab === 'customers' && <Customers onNewOrder={(customer) => { setNewOrder({ customer }); setActiveAdminTab('orders'); }} />}
                      {activeAdminTab === 'products' && <Products />}
                      {activeAdminTab === 'collections' && <CollectionsManager />}
                      {activeAdminTab === 'discounts' && <Discounts />}
                      {activeAdminTab === 'content' && <ContentCMS setActiveAdminTab={setActiveAdminTab} />}
                      {activeAdminTab === 'storefront' && <OnlineStore setActiveAdminTab={setActiveAdminTab} />}
                      {activeAdminTab === 'settings' && <StoreSettings />}
                    </RoleAccessWrapper>
                  )}
              </Suspense>
            </main>
          </div>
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
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>| Real-time layout, pricing & palette changes preview</span>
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

          {/* Scrollable Live Preview Screen */}
          <div style={{
            flex: 1,
            backgroundColor: '#0f172a',
            overflowY: 'auto',
            display: 'flex',
            justifyContent: 'center',
            padding: previewDeviceMode === 'mobile' ? '2rem 1rem' : '0'
          }}>
            <div style={{
              width: previewDeviceMode === 'mobile' ? '390px' : '100%',
              minHeight: previewDeviceMode === 'mobile' ? '800px' : '100%',
              maxHeight: previewDeviceMode === 'mobile' ? '800px' : 'none',
              backgroundColor: '#ffffff',
              boxShadow: previewDeviceMode === 'mobile' ? '0 25px 50px -12px rgba(0, 0, 0, 0.7)' : 'none',
              borderRadius: previewDeviceMode === 'mobile' ? '24px' : '0',
              border: previewDeviceMode === 'mobile' ? '8px solid #334155' : 'none',
              overflow: previewDeviceMode === 'mobile' ? 'auto' : 'visible',
              position: 'relative'
            }}>
              <div className={`theme-${layout?.themeColors || 'teal'} product-list-${layout?.productListColor || 'white'}`}>
                <Navbar activeTab={activeTab} setActiveTab={setActiveTab} setSelectedProductId={setSelectedProductId} toggleCartOpen={toggleCartOpen} />
                <main style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                  {activeTab === 'home' && <Home setActiveTab={setActiveTab} setSelectedProductId={setSelectedProductId} />}
                  {activeTab === 'catalog' && (
                    selectedProductId ? (
                      <PDP productId={selectedProductId} setSelectedProductId={setSelectedProductId} setActiveTab={setActiveTab} />
                    ) : (
                      <Catalog selectedProductId={selectedProductId} setSelectedProductId={setSelectedProductId} />
                    )
                  )}
                  {activeTab === 'services' && <Services />}
                  {(activeTab === 'blog' || activeTab === 'faq') && <HelpPage />}
                  {activeTab === 'checkout' && <Checkout setActiveTab={setActiveTab} onNavigate={navigateTo} />}
                  {activeTab === 'userPortal' && <UserPortal setSelectedProductId={setSelectedProductId} setActiveTab={setActiveTab} toggleCartOpen={toggleCartOpen} />}
                </main>
              </div>
            </div>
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
