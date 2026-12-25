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
import RequestCallbackWidget from './components/Storefront/RequestCallbackWidget';
import OrderTracking from './components/Storefront/OrderTracking';
import LegalPage from './components/Storefront/LegalPage';
import { parsePath, pathFor, findProductBySlug, findCategoryBySlug, LEGAL_PAGES } from './routing';

// Admin pages load on demand, so shoppers never download them
import RoleAccessWrapper from './components/Admin/RoleAccessWrapper';

import { 
  ShieldCheck, LayoutDashboard, ShoppingBag, FolderHeart, 
  Users, TicketPercent, Globe, Award, HelpCircle, ShieldAlert,
  MessageSquare, BookOpen, ArrowLeft, Settings, LogOut, Plus,
  Eye, Monitor, Smartphone, ExternalLink
} from 'lucide-react';

const Dashboard = lazy(() => import('./components/Admin/Dashboard'));
const Orders = lazy(() => import('./components/Admin/Orders'));
const Products = lazy(() => import('./components/Admin/Products'));
const Customers = lazy(() => import('./components/Admin/Customers'));
const OnlineStore = lazy(() => import('./components/Admin/OnlineStore'));
const MarketingAnalytics = lazy(() => import('./components/Admin/MarketingAnalytics'));
const Discounts = lazy(() => import('./components/Admin/Discounts'));
const StoreSettings = lazy(() => import('./components/Admin/StoreSettings'));
const ContentCMS = lazy(() => import('./components/Admin/ContentCMS'));
const MarketsManager = lazy(() => import('./components/Admin/MarketsManager'));
const AdminLogin = lazy(() => import('./components/Admin/AdminLogin'));

const AdminLoading = () => (
  <div role="status" style={{ padding: '4rem 2rem', textAlign: 'center', color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Loading…</div>
);

function AppContent() {
  const { layout, storeSettings, userRole, orders, storeProducts: products, catalogSettled, trackPageView, authUser, authLoading, staffRecordLoading, isStaff, signOutStaff } = useContext(AppContext);
  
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
  const [isProductsMenuOpen, setIsProductsMenuOpen] = useState(true);

  // Track page views dynamically (works for existing & newly created pages)
  React.useEffect(() => {
    if (viewMode === 'storefront') {
      if (activeTab === 'catalog' && selectedProductId) {
        trackPageView?.('pdp', 'Product Details (PDP)', window.location.pathname);
      } else {
        const tabInfo = layout.navigationTabs?.find(t => t.id === activeTab);
        const pageName = tabInfo ? tabInfo.label : (activeTab.charAt(0).toUpperCase() + activeTab.slice(1) + ' Page');
        const pagePath = `/${activeTab.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
        trackPageView?.(activeTab, pageName, pagePath);
      }
    }
  }, [activeTab, selectedProductId, viewMode, layout.navigationTabs]);

  // Listen for openLivePreviewModal event from anywhere in Admin
  React.useEffect(() => {
    const handleOpenPreview = () => setShowLivePreviewModal(true);
    window.addEventListener('openLivePreviewModal', handleOpenPreview);
    return () => window.removeEventListener('openLivePreviewModal', handleOpenPreview);
  }, []);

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

          <main style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            {activeTab === 'home' && (
              <Home 
                setActiveTab={setActiveTab} 
                setSelectedProductId={setSelectedProductId} 
              />
            )}
            
            {activeTab === 'catalog' && (
              (pendingProductSlug || pendingCollectionSlug) && !selectedProductId ? (
                <div style={{ padding: '4rem 1.5rem', textAlign: 'center', color: 'hsl(var(--text-muted))', flex: 1 }}>Loading…</div>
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

          {/* Request Callback Floating Widget */}
          <RequestCallbackWidget />

          {/* WhatsApp floating widget */}
          <a
            className="sticky-whatsapp-btn"
            title="Chat on WhatsApp"
            aria-label="Chat on WhatsApp"
            target="_blank"
            rel="noopener noreferrer"
            href={`https://wa.me/${(storeSettings?.whatsappPhone || '919840123456').replace(/\D/g, '')}?text=${encodeURIComponent('Hello, I have an equipment inquiry.')}`}
          >
            <MessageSquare size={28} fill="white" stroke="none" />
          </a>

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
                    Helpline: {layout?.footerContactPhone || storeSettings?.storePhone || '+91 98401 23456'}<br/>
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
            <div className="system-banner" style={{ backgroundColor: '#1e293b', borderBottom: '1px solid #475569' }}>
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

              {/* Home */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'dashboard' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('dashboard')}
              >
                <LayoutDashboard size={18} />
                <span>Home</span>
              </button>

              {/* Orders with Badge count */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'orders' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('orders')}
                style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <ShoppingBag size={18} />
                  <span>Orders</span>
                </div>
                <span style={{ 
                  backgroundColor: '#cbd5e1', 
                  color: '#1e293b', 
                  fontSize: '0.7rem', 
                  padding: '2px 6px', 
                  borderRadius: '10px', 
                  fontWeight: '700' 
                }}>
                  {orders ? orders.length : 0}
                </span>
              </button>

              {/* Products Item with Sub-Menus */}
              <button
                className={`admin-sidebar-link ${['products', 'collections', 'purchase_orders', 'transfers', 'gift_cards'].includes(activeAdminTab) ? 'active' : ''}`}
                onClick={() => {
                  setIsProductsMenuOpen(!isProductsMenuOpen);
                  setActiveAdminTab('products');
                }}
                style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <FolderHeart size={18} />
                  <span>Products</span>
                </div>
                <span style={{ fontSize: '0.75rem', opacity: 0.6 }}>
                  {isProductsMenuOpen ? '▼' : '▶'}
                </span>
              </button>

              {/* Products Submenus Indented */}
              {isProductsMenuOpen && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', paddingLeft: '1.5rem', marginTop: '0.2rem', marginBottom: '0.4rem' }}>
                  {[
                    { id: 'collections', label: 'Collections' },
                    { id: 'products', label: 'Inventory' },
                    { id: 'purchase_orders', label: 'Purchase orders' },
                    { id: 'transfers', label: 'Transfers' },
                    { id: 'gift_cards', label: 'Gift cards' }
                  ].map(sub => (
                    <button
                      key={sub.id}
                      onClick={() => setActiveAdminTab(sub.id)}
                      style={{
                        padding: '0.4rem 0.75rem',
                        fontSize: '0.8rem',
                        fontWeight: activeAdminTab === sub.id ? '700' : '500',
                        color: activeAdminTab === sub.id ? 'hsl(var(--primary))' : 'hsl(var(--text-muted))',
                        textAlign: 'left',
                        borderRadius: '4px',
                        backgroundColor: activeAdminTab === sub.id ? 'hsl(var(--secondary) / 0.5)' : 'transparent',
                        transition: 'all var(--transition-fast)'
                      }}
                    >
                      • {sub.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Customers */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'customers' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('customers')}
              >
                <Users size={18} />
                <span>Customers</span>
              </button>

              {/* Growth */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'marketing' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('marketing')}
              >
                <Globe size={18} />
                <span>Growth</span>
              </button>

              {/* Discounts */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'discounts' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('discounts')}
              >
                <TicketPercent size={18} />
                <span>Discounts</span>
              </button>

              {/* Content */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'content' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('content')}
              >
                <BookOpen size={18} />
                <span>Content</span>
              </button>

              {/* Markets */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'markets' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('markets')}
              >
                <Globe size={18} />
                <span>Markets</span>
              </button>

              {/* Analytics */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'analytics' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('analytics')}
              >
                <LayoutDashboard size={18} />
                <span>Analytics</span>
              </button>

              {/* Sales Channels Segment Header */}
              <div style={{ 
                fontSize: '0.75rem', 
                color: 'hsl(var(--text-muted))', 
                fontWeight: '700', 
                padding: '0.75rem 0.5rem 0.25rem',
                textTransform: 'uppercase',
                borderTop: '1px solid hsl(var(--border))',
                marginTop: '0.5rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span>Sales channels</span>
                <span>›</span>
              </div>

              {/* Online Store */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'storefront' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('storefront')}
              >
                <Award size={18} />
                <span>Online Store</span>
              </button>

              {/* Store Settings */}
              <button
                className={`admin-sidebar-link ${activeAdminTab === 'settings' ? 'active' : ''}`}
                onClick={() => setActiveAdminTab('settings')}
              >
                <Settings size={18} />
                <span>Settings</span>
              </button>
            </aside>

            {/* Inner Content Grid */}
            <main className="admin-content">
              <Suspense fallback={<AdminLoading />}>
                  {activeAdminTab === 'dashboard' && <Dashboard setActiveAdminTab={setActiveAdminTab} />}
                  
                  {activeAdminTab === 'orders' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Order/Support Agent']} currentRole={userRole}>
                      <Orders />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'products' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager']} currentRole={userRole}>
                      <Products />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'collections' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager']} currentRole={userRole}>
                      <CollectionsManager />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'purchase_orders' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager']} currentRole={userRole}>
                      <MockAdminPanel title="Purchase Orders" desc="Record purchase orders, verify supplier inventories, and track inbound medical stock receipts." />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'transfers' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager']} currentRole={userRole}>
                      <MockAdminPanel title="Inventory Transfers" desc="Track medical equipment shipments and stock movements between warehouse centers and local Chennai showrooms." />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'gift_cards' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Marketing Manager']} currentRole={userRole}>
                      <MockAdminPanel title="Gift Cards & Credits" desc="Issue, inspect, and configure medical patient wellness gift vouchers and credit logs." />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'customers' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Order/Support Agent']} currentRole={userRole}>
                      <Customers />
                    </RoleAccessWrapper>
                  )}

                  {(activeAdminTab === 'analytics' || activeAdminTab === 'marketing') && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Marketing Manager']} currentRole={userRole}>
                      <MarketingAnalytics />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'discounts' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Marketing Manager']} currentRole={userRole}>
                      <Discounts />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'content' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager', 'Content Editor']} currentRole={userRole}>
                      <ContentCMS />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'markets' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin']} currentRole={userRole}>
                      <MarketsManager />
                    </RoleAccessWrapper>
                  )}

                  {activeAdminTab === 'storefront' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin', 'Store/Catalog Manager', 'Content Editor']} currentRole={userRole}>
                      <OnlineStore />
                    </RoleAccessWrapper>
                  )}


                  {activeAdminTab === 'settings' && (
                    <RoleAccessWrapper allowedRoles={['Super Admin']} currentRole={userRole}>
                      <StoreSettings />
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

function CollectionsManager() {
  const { layout, updateLayout, products, setProducts, updateProduct, updateProductsBatch, showConfirm, storeSettings } = useContext(AppContext);
  const collections = layout.collectionsList || [];
  
  const [editingIndex, setEditingIndex] = useState(null);
  const [editColName, setEditColName] = useState('');
  const [editColImage, setEditColImage] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState('');
  const [tempSelectedIds, setTempSelectedIds] = useState([]);

  const isProductInCollection = (p, colName) => {
    if (!p || !colName) return false;
    const nameNorm = colName.toLowerCase().trim();
    const cleanNorm = nameNorm.replace(/\b(collection|collections|page|items|store|highlight|highlights)\b/gi, '').trim();

    const pCat = (p.category || '').toLowerCase().trim();
    if (pCat === nameNorm || (cleanNorm.length > 2 && pCat === cleanNorm)) return true;

    let pColls = [];
    if (Array.isArray(p.collections)) {
      pColls = p.collections.map(c => String(c).toLowerCase().trim());
    } else if (typeof p.collections === 'string' && p.collections.trim()) {
      pColls = p.collections.split(',').map(c => c.toLowerCase().trim());
    }

    return pColls.some(c => 
      c === nameNorm || 
      c === cleanNorm || 
      (cleanNorm.length > 2 && c.includes(cleanNorm)) ||
      (c.length > 2 && cleanNorm.includes(c))
    );
  };

  // JPG File Uploader inside Collection editor
  const handleJpgCollectionUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.type !== 'image/jpeg' && !file.name.toLowerCase().endsWith('.jpg') && !file.name.toLowerCase().endsWith('.jpeg')) {
      alert('Only JPG/JPEG files are allowed!');
      return;
    }
    const reader = new FileReader();
    reader.onload = (evt) => {
      setEditColImage(evt.target.result);
    };
    reader.readAsDataURL(file);
  };

  const handleStartEdit = (idx) => {
    setEditingIndex(idx);
    setEditColName(collections[idx]?.name || '');
    setEditColImage(collections[idx]?.image || '');
  };

  const handleCreateCollection = () => {
    const newCol = {
      name: `New Collection ${collections.length + 1}`,
      image: 'https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?w=600'
    };
    const updated = [...collections, newCol];
    updateLayout({ collectionsList: updated });
    setEditingIndex(updated.length - 1);
    setEditColName(newCol.name);
    setEditColImage(newCol.image);
  };

  const handleDeleteCollection = (idxToDelete) => {
    const colToDeleteName = collections[idxToDelete]?.name;
    const doDelete = () => {
      const updated = collections.filter((_, i) => i !== idxToDelete);
      updateLayout({ collectionsList: updated });
      setEditingIndex(null);
    };
    if (showConfirm) {
      showConfirm('Delete Collection', `Are you sure you want to delete collection "${colToDeleteName}"?`, doDelete);
    } else if (window.confirm(`Are you sure you want to delete collection "${colToDeleteName}"?`)) {
      doDelete();
    }
  };

  const handleSaveCollectionDetails = () => {
    const oldName = collections[editingIndex]?.name;
    const targetName = editColName.trim() || oldName || 'Collection';
    const updatedColls = [...collections];
    updatedColls[editingIndex] = {
      ...updatedColls[editingIndex],
      name: targetName,
      slug: targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      image: editColImage.trim() || updatedColls[editingIndex].image
    };
    
    updateLayout({ collectionsList: updatedColls });

    if (oldName && oldName.toLowerCase().trim() !== targetName.toLowerCase().trim()) {
      const updatedProducts = products.map(p => {
        if (isProductInCollection(p, oldName)) {
          const existingColls = Array.isArray(p.collections) ? p.collections : [];
          const filtered = existingColls.filter(c => String(c).toLowerCase().trim() !== oldName.toLowerCase().trim());
          const newColls = [...filtered, targetName];
          return {
            ...p,
            category: p.category && p.category.toLowerCase().trim() === oldName.toLowerCase().trim() ? targetName : p.category,
            collections: newColls
          };
        }
        return p;
      });

      if (updateProductsBatch) {
        updateProductsBatch(updatedProducts);
      } else {
        setProducts(updatedProducts);
      }
    }

    setEditingIndex(null);
    alert('Collection details saved successfully!');
  };

  const handleOpenProductSelector = () => {
    const targetName = editColName.trim() || collections[editingIndex]?.name || '';
    const currentProductIds = products
      .filter(p => isProductInCollection(p, targetName))
      .map(p => p.id);
    setTempSelectedIds(currentProductIds);
    setModalSearch('');
    setIsModalOpen(true);
  };

  const handleApplyProductsToCollection = () => {
    const oldName = collections[editingIndex]?.name;
    const targetName = editColName.trim() || oldName || 'Collection';
    
    // Save collection details first
    const updatedColls = [...collections];
    updatedColls[editingIndex] = { 
      ...updatedColls[editingIndex],
      name: targetName, 
      slug: targetName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      image: editColImage 
    };
    updateLayout({ collectionsList: updatedColls });

    // Single pass batch update to update products list cleanly
    const updatedProducts = products.map(p => {
      const isSelected = tempSelectedIds.includes(p.id);
      const inOldCol = oldName ? isProductInCollection(p, oldName) : false;
      const inNewCol = isProductInCollection(p, targetName);
      const inCol = inOldCol || inNewCol;

      let existingColls = Array.isArray(p.collections) 
        ? p.collections 
        : (typeof p.collections === 'string' ? p.collections.split(',') : []);
      existingColls = existingColls.map(c => String(c).trim()).filter(Boolean);

      if (isSelected) {
        // Remove old name if renamed, ensure targetName is present
        const filteredColls = existingColls.filter(c => c.toLowerCase() !== oldName?.toLowerCase());
        const hasTarget = filteredColls.some(c => c.toLowerCase() === targetName.toLowerCase());
        const newColls = hasTarget ? filteredColls : [...filteredColls, targetName];

        return { 
          ...p, 
          category: targetName,
          collections: newColls 
        };
      } else if (!isSelected && inCol) {
        // Unselected product: remove both oldName and targetName from collections
        const newColls = existingColls.filter(c => 
          c.toLowerCase() !== targetName.toLowerCase() && 
          (!oldName || c.toLowerCase() !== oldName.toLowerCase())
        );
        const newCat = (p.category && (p.category.toLowerCase() === targetName.toLowerCase() || (oldName && p.category.toLowerCase() === oldName.toLowerCase()))) 
          ? (newColls[0] || 'Home Care') 
          : p.category;

        return { 
          ...p, 
          category: newCat, 
          collections: newColls 
        };
      }
      return p;
    });

    if (updateProductsBatch) {
      updateProductsBatch(updatedProducts);
    } else {
      setProducts(updatedProducts);
    }
    setIsModalOpen(false);
    alert(`Successfully linked ${tempSelectedIds.length} product(s) to collection "${targetName}"!`);
  };

  const handleUnselectSingleProduct = (productId) => {
    const targetName = editColName.trim() || collections[editingIndex]?.name || '';
    if (!targetName || !productId) return;

    const updatedProducts = products.map(p => {
      if (p.id === productId) {
        const existingColls = Array.isArray(p.collections) ? p.collections : [];
        const newColls = existingColls.filter(c => String(c).toLowerCase().trim() !== targetName.toLowerCase().trim());
        const newCat = (p.category && p.category.toLowerCase().trim() === targetName.toLowerCase().trim()) 
          ? (newColls[0] || 'Home Care') 
          : p.category;
        return { ...p, category: newCat, collections: newColls };
      }
      return p;
    });

    if (updateProductsBatch) {
      updateProductsBatch(updatedProducts);
    } else {
      setProducts(updatedProducts);
    }
  };

  const handleUnselectAllProductsFromCollection = () => {
    const targetName = editColName.trim() || collections[editingIndex]?.name || '';
    if (!targetName) return;

    showConfirm('Unselect All Products', `Are you sure you want to unselect all products from collection "${targetName}"?`, () => {
      const updatedProducts = products.map(p => {
        if (isProductInCollection(p, targetName)) {
          const existingColls = Array.isArray(p.collections) ? p.collections : [];
          const newColls = existingColls.filter(c => String(c).toLowerCase().trim() !== targetName.toLowerCase().trim());
          const newCat = (p.category && p.category.toLowerCase().trim() === targetName.toLowerCase().trim()) 
            ? (newColls[0] || 'Home Care') 
            : p.category;
          return { ...p, category: newCat, collections: newColls };
        }
        return p;
      });

      if (updateProductsBatch) {
        updateProductsBatch(updatedProducts);
      } else {
        setProducts(updatedProducts);
      }
    });
  };

  const toggleModalProduct = (id) => {
    setTempSelectedIds(prev => 
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="animate-fade-in">
      {editingIndex === null ? (
        /* ================= COLLECTIONS OVERVIEW ================= */
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
            <div>
              <h1 style={{ fontSize: '1.75rem', fontWeight: '800', color: '#1e293b' }}>Collections</h1>
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.875rem' }}>Organize store products into collections featured on the storefront.</p>
            </div>
            <button 
              className="btn btn-primary" 
              onClick={handleCreateCollection}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Plus size={16} /> Create collection
            </button>
          </div>

          <div className="grid-auto">
            {collections.map((col, idx) => {
              const matchedProducts = products.filter(p => isProductInCollection(p, col.name));
              return (
                <div key={idx} className="card card-hover" style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', backgroundColor: 'white' }}>
                  <div style={{ 
                    width: '60px', 
                    height: '60px', 
                    borderRadius: '50%', 
                    backgroundColor: '#f8fafc', 
                    border: '1px solid #e2e8f0',
                    overflow: 'hidden', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center',
                    flexShrink: 0
                  }}>
                    <img src={col.image} alt={col.name} style={{ width: '80%', height: '80%', objectFit: 'contain' }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <h3 style={{ fontSize: '0.95rem', fontWeight: '800', color: 'hsl(var(--text-main))', marginBottom: '0.25rem' }}>{col.name}</h3>
                    <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))', fontWeight: '600' }}>{matchedProducts.length} items linked in catalog</span>
                  </div>
                  <button 
                    className="btn btn-outline" 
                    style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem' }} 
                    onClick={() => handleStartEdit(idx)}
                  >
                    Edit Collection
                  </button>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* ================= COLLECTIONS DETAILED EDITOR PANEL ================= */
        <div style={{ maxWidth: '800px', margin: '0 auto' }}>
          
          {/* Header Controls */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <button 
                onClick={() => setEditingIndex(null)} 
                style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b', display: 'flex', alignItems: 'center' }}
              >
                <ArrowLeft size={18} />
              </button>
              <h1 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#1e293b' }}>
                Collection details
              </h1>
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
              <button 
                type="button"
                className="btn btn-outline" 
                style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem', backgroundColor: '#3b82f6', color: 'white', borderColor: '#2563eb', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    const targetName = editColName.trim() || collections[editingIndex]?.name || '';
                    if (targetName) window.__pendingCategory = targetName;
                  }
                  window.dispatchEvent(new CustomEvent('openLivePreviewModal'));
                }}
              >
                <Eye size={14} /> Live Store Preview
              </button>
              <button 
                className="btn btn-outline" 
                onClick={() => handleDeleteCollection(editingIndex)}
                style={{ color: '#ef4444', borderColor: '#fecdd3' }}
              >
                Delete collection
              </button>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveCollectionDetails}
              >
                Save details
              </button>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1.5rem', alignItems: 'start' }}>
            
            {/* Left Content Card */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Core Details */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: '700' }}>Collection Title</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={editColName}
                    onChange={(e) => setEditColName(e.target.value)}
                  />
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label" style={{ fontWeight: '700' }}>Cover Image (Only JPG)</label>
                  <input 
                    type="file" 
                    accept=".jpg,.jpeg"
                    onChange={handleJpgCollectionUpload}
                    style={{ fontSize: '0.75rem', marginTop: '0.5rem', display: 'block' }}
                  />
                  {editColImage && (
                    <img src={editColImage} alt="Cover Preview" style={{ width: '80px', height: '80px', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '6px', marginTop: '0.75rem' }} />
                  )}
                </div>
              </div>

              {/* Products in this Collection */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <h3 style={{ fontSize: '0.9rem', fontWeight: '800', color: '#1e293b' }}>Collection Products</h3>
                  <button 
                    className="btn btn-outline" 
                    style={{ padding: '0.4rem 0.75rem', fontSize: '0.75rem' }}
                    onClick={handleOpenProductSelector}
                  >
                    Select products to include
                  </button>
                </div>

                {/* List currently selected products */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {products
                    .filter(p => isProductInCollection(p, editColName.trim() || collections[editingIndex]?.name || ''))
                    .map(p => (
                      <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, overflow: 'hidden' }}>
                          <img src={p.image} alt={p.title} style={{ width: '36px', height: '36px', aspectRatio: '1 / 1', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '4px', backgroundColor: 'white', flexShrink: 0 }} />
                          <span style={{ fontSize: '0.8rem', fontWeight: '600', color: '#334155', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{p.title}</span>
                        </div>
                        <button 
                          type="button"
                          className="btn btn-outline" 
                          style={{ padding: '2px 8px', fontSize: '0.7rem', color: '#ef4444', borderColor: '#fecdd3', flexShrink: 0 }}
                          onClick={() => handleUnselectSingleProduct(p.id)}
                          title="Remove product from this collection"
                        >
                          ✕ Unselect
                        </button>
                      </div>
                    ))}

                  {products.filter(p => isProductInCollection(p, editColName.trim() || collections[editingIndex]?.name || '')).length > 0 && (
                    <button 
                      type="button"
                      className="btn btn-outline" 
                      style={{ marginTop: '0.75rem', padding: '0.4rem 0.75rem', fontSize: '0.75rem', color: '#ef4444', borderColor: '#fecdd3', width: '100%' }}
                      onClick={handleUnselectAllProductsFromCollection}
                    >
                      ✕ Unselect All Products
                    </button>
                  )}

                  {products.filter(p => isProductInCollection(p, editColName.trim() || collections[editingIndex]?.name || '')).length === 0 && (
                    <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>No products linked to this collection yet.</span>
                  )}
                </div>
              </div>

              {/* Search Engine Listing Card for Collection (Identical to Product Page SEO) */}
              <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h3 style={{ fontSize: '0.9rem', fontWeight: '800', marginBottom: '1rem', color: '#1e293b' }}>Search engine listing</h3>
                
                {/* SERP Snippet Preview */}
                <div style={{ marginBottom: '1.25rem', backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                  <div style={{ color: '#5f6368', fontSize: '11px', marginBottom: '2px' }}>
                    https://{storeSettings?.domain || 'health-care-ecommerce.vercel.app'}/collections/{collections[editingIndex].slug || collections[editingIndex].name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, '')}
                  </div>
                  <h5 style={{ color: '#1a0dab', fontSize: '15px', fontWeight: 'normal', margin: 0 }}>
                    {collections[editingIndex].metaTitle || `${collections[editingIndex].name} Collection - Buy Online | AyuMedCare`}
                  </h5>
                  <p style={{ color: '#4d5156', margin: '4px 0 0', fontSize: '12px', lineHeight: '1.4' }}>
                    {collections[editingIndex].metaDescription || `Explore top-rated ${collections[editingIndex].name} medical supplies, clinical equipment, and patient care essentials with doorstep setup in Chennai.`}
                  </p>
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label className="form-label">Page title</label>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{(collections[editingIndex].metaTitle || '').length} of 70 characters used</span>
                  </div>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder={`${collections[editingIndex].name} Collection - Buy Online | AyuMedCare`}
                    value={collections[editingIndex].metaTitle || ''} 
                    onChange={(e) => {
                      const updated = [...collections];
                      updated[editingIndex].metaTitle = e.target.value;
                      updateLayout({ collectionsList: updated });
                    }} 
                    maxLength={70}
                  />
                </div>

                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <label className="form-label">Meta description</label>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>{(collections[editingIndex].metaDescription || '').length} of 320 characters used</span>
                  </div>
                  <textarea 
                    className="form-input" 
                    style={{ minHeight: '65px', fontFamily: 'inherit' }}
                    placeholder={`Explore top-rated ${collections[editingIndex].name} medical supplies with doorstep setup.`}
                    value={collections[editingIndex].metaDescription || ''} 
                    onChange={(e) => {
                      const updated = [...collections];
                      updated[editingIndex].metaDescription = e.target.value;
                      updateLayout({ collectionsList: updated });
                    }} 
                    maxLength={320}
                  ></textarea>
                </div>

                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">URL handle</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder={collections[editingIndex].name.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, '')}
                    value={collections[editingIndex].slug || ''} 
                    onChange={(e) => {
                      const updated = [...collections];
                      updated[editingIndex].slug = e.target.value.toLowerCase().replace(/ /g, '-').replace(/[^\w-]/g, '');
                      updateLayout({ collectionsList: updated });
                    }} 
                  />
                </div>
              </div>

            </div>

            {/* Right details summary */}
            <div className="card" style={{ backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <h4 style={{ fontSize: '0.8rem', fontWeight: '800', color: '#1e293b', marginBottom: '0.5rem' }}>Status</h4>
              <div style={{ fontSize: '0.75rem', color: '#475569', fontWeight: '600' }}>Active on Storefront</div>
            </div>

          </div>

          {/* ================= "SELECT PRODUCTS TO INCLUDE" MODAL POP-UP (IMAGE 3) ================= */}
          {isModalOpen && (
            <div style={{ 
              position: 'fixed', 
              top: 0, left: 0, right: 0, bottom: 0, 
              backgroundColor: 'rgba(0, 0, 0, 0.45)', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center', 
              zIndex: 9999 
            }}
            onClick={() => setIsModalOpen(false)}
            >
              <div style={{ 
                width: '600px', 
                maxHeight: '80vh', 
                backgroundColor: '#ffffff', 
                borderRadius: '12px', 
                boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)', 
                display: 'flex', 
                flexDirection: 'column', 
                overflow: 'hidden' 
              }}
              onClick={(e) => e.stopPropagation()}
              >
                {/* Modal Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0' }}>
                  <h3 style={{ fontSize: '1rem', fontWeight: '800', color: '#1e293b', margin: 0 }}>Select products to include</h3>
                  <button 
                    onClick={() => setIsModalOpen(false)} 
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', fontSize: '1.25rem', color: '#94a3b8', fontWeight: 'bold' }}
                  >
                    ✕
                  </button>
                </div>

                {/* Modal Search Filter bar */}
                <div style={{ padding: '0.75rem 1.5rem', display: 'flex', gap: '0.5rem', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  <input 
                    type="text" 
                    placeholder="Search products" 
                    className="form-input" 
                    value={modalSearch} 
                    onChange={(e) => setModalSearch(e.target.value)}
                    style={{ flex: 1, padding: '0.4rem 0.75rem', fontSize: '0.85rem' }} 
                  />
                  <select style={{ border: '1px solid #cbd5e1', borderRadius: '6px', padding: '0.4rem', fontSize: '0.8rem', fontWeight: '600' }}>
                    <option>Search by All</option>
                  </select>
                  <button className="btn btn-outline" style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }} onClick={() => alert('Filter queries are pre-sorted.')}>+ Add filter</button>
                </div>

                {/* Modal Scrollable Checklist */}
                <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.5rem' }}>
                  {products
                    .filter(p => p.title.toLowerCase().includes(modalSearch.toLowerCase()))
                    .map(p => {
                      const isChecked = tempSelectedIds.includes(p.id);
                      return (
                        <div 
                          key={p.id} 
                          onClick={() => toggleModalProduct(p.id)}
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '1rem', 
                            padding: '0.6rem 0.5rem', 
                            borderBottom: '1px solid #f1f5f9', 
                            cursor: 'pointer',
                            backgroundColor: isChecked ? '#f8fafc' : 'transparent' 
                          }}
                        >
                          <input 
                            type="checkbox" 
                            checked={isChecked} 
                            onChange={() => {}} // toggled by row click
                            style={{ width: '16px', height: '16px', accentColor: '#2563eb', pointerEvents: 'none' }} 
                          />
                          <img src={p.image} alt={p.title} style={{ width: '40px', height: '40px', aspectRatio: '1 / 1', objectFit: 'contain', border: '1px solid #e2e8f0', borderRadius: '4px', backgroundColor: 'white' }} />
                          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
                            <span style={{ fontSize: '0.825rem', fontWeight: '600', color: '#1e293b' }}>{p.title}</span>
                            <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Category: {p.category}</span>
                          </div>
                          {p.stock === 0 && (
                            <span style={{ backgroundColor: '#f1f5f9', color: '#475569', fontSize: '0.65rem', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>Archived</span>
                          )}
                        </div>
                      );
                    })}
                </div>

                {/* Modal Footer */}
                <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#f8fafc' }}>
                  <button 
                    className="btn btn-outline" 
                    style={{ padding: '0.4rem 1rem', fontSize: '0.8rem', color: '#ef4444', borderColor: '#fecdd3' }} 
                    onClick={() => setTempSelectedIds([])}
                  >
                    ✕ Unselect All
                  </button>
                  <div style={{ display: 'flex', gap: '0.75rem' }}>
                    <button className="btn btn-outline" style={{ padding: '0.4rem 1.25rem' }} onClick={() => setIsModalOpen(false)}>Cancel</button>
                    <button className="btn btn-primary" style={{ padding: '0.4rem 1.25rem' }} onClick={handleApplyProductsToCollection}>Save Selection</button>
                  </div>
                </div>

              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}

function MockAdminPanel({ title, desc }) {
  return (
    <div className="card text-center animate-fade-in" style={{ padding: '4rem 2rem', maxWidth: '600px', margin: '3rem auto' }}>
      <div style={{ backgroundColor: 'hsl(var(--secondary))', color: 'hsl(var(--secondary-foreground))', width: '56px', height: '56px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
        <LayoutDashboard size={28} />
      </div>
      <h2 style={{ fontSize: '1.25rem', fontWeight: '800', marginBottom: '0.5rem' }}>{title} Dashboard</h2>
      <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', marginBottom: '1.5rem', lineHeight: '1.5' }}>
        {desc}
      </p>
      <div className="badge badge-primary">Phase 2 Candidate</div>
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
