import React, { useState, useContext, useEffect } from 'react';
import { AppContext } from '../../context/AppContext';
import { collectionLabel } from '../../collections';
import { ChevronDown, Home as HomeIcon, LayoutGrid, ShoppingCart, User, Phone, ShieldCheck } from 'lucide-react';
import SearchBox from './SearchBox';
import ShopMenu from './ShopMenu';

export default function Navbar({ activeTab, setActiveTab, setSelectedProductId, setViewMode, toggleCartOpen, layoutOverride }) {
  const { layout: contextLayout, cart, storeSettings } = useContext(AppContext);
  const layout = layoutOverride || contextLayout;
  const [menuOpen, setMenuOpen] = useState(false);

  const [currentCategory, setCurrentCategory] = useState(() => (typeof window !== 'undefined' && window.__pendingCategory) ? window.__pendingCategory : 'All');

  useEffect(() => {
    const handleCategoryChange = (e) => {
      if (e && e.detail) {
        setCurrentCategory(e.detail);
      }
    };
    window.addEventListener('selectCategory', handleCategoryChange);
    return () => window.removeEventListener('selectCategory', handleCategoryChange);
  }, []);

  const openProduct = (id) => {
    setSelectedProductId?.(id);
    setActiveTab('catalog');
    window.dispatchEvent(new CustomEvent('selectProduct', { detail: id }));
  };

  const openCollection = (name) => {
    setMenuOpen(false);
    window.__pendingCategory = name;
    setCurrentCategory(name);
    setSelectedProductId?.(null);
    setActiveTab('catalog');
    window.dispatchEvent(new CustomEvent('selectCategory', { detail: name }));
  };

  const search = (text) => {
    setSelectedProductId?.(null); // leave any open product page
    setActiveTab('catalog');
    setTimeout(() => window.dispatchEvent(new CustomEvent('filterSearch', { detail: text })), 50); // once the list is on the page
  };

  const cartItemsCount = cart.reduce((acc, curr) => acc + curr.qty, 0);

  return (
    <header style={{ position: 'relative', zIndex: 1000 }}>
      {!layout?.hiddenSections?.includes('announcementBar') && (
        <div className="announcement-bar" style={{ backgroundColor: 'hsl(var(--primary))', color: 'white', fontSize: '0.8rem', padding: '0.4rem 1rem', textAlign: 'center', fontWeight: '500' }}>
          {layout.announcementBar}
        </div>
      )}

      {/* Main Navigation Row */}
      <div style={{ borderBottom: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))' }}>
        <div className="navbar-container" style={{ maxWidth: '1280px', margin: '0 auto', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
          
          {/* Logo */}
          <button type="button" aria-label={`${layout?.logoText || storeSettings?.storeName || 'Store'}: home page`} className="navbar-logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }} onClick={() => setActiveTab('home')}>
            <span style={{ display: 'inline-block', backgroundColor: 'hsl(var(--primary))', color: 'white', borderRadius: '8px', padding: '6px' }}>
              <ShieldCheck size={24} />
            </span>
            <span style={{ fontSize: '1.4rem', fontWeight: '800', color: 'hsl(var(--primary))', letterSpacing: '-0.03em' }}>
              {layout?.logoText || storeSettings?.storeName || 'Health Care'}
            </span>
          </button>

          <SearchBox layout={layout} onProduct={openProduct} onCollection={openCollection} onSearch={search} />

          {/* Support Widget & Action Indicators */}
          <div className="navbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            <a href={`tel:${storeSettings?.storePhone || '+919342563200'}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: '600', color: 'hsl(var(--text-main))' }} className="navbar-call-btn btn-ghost btn" title="Call Us Support">
              <Phone size={18} style={{ color: 'hsl(var(--primary))' }} />
              <span className="hide-mobile">{storeSettings?.storePhone ? `Call ${storeSettings.storePhone}` : 'Call Support'}</span>
            </a>

            <button 
              className="navbar-account-btn btn btn-ghost" 
              style={{ position: 'relative', padding: '0.5rem' }} 
              onClick={() => setActiveTab('userPortal')}
              title="My Account"
              aria-label="My account"
            >
              <User size={22} style={{ color: 'hsl(var(--text-main))' }} />
            </button>

            <button 
              className="navbar-cart-btn btn btn-primary" 
              style={{ position: 'relative', borderRadius: '99px', padding: '0.6rem 1rem' }} 
              onClick={toggleCartOpen}
              title="Cart"
              aria-label={`Cart, ${cartItemsCount} items`}
            >
              <ShoppingCart size={18} />
              <span className="hide-mobile" style={{ fontSize: '0.85rem', fontWeight: '600' }}>Cart</span>
              {cartItemsCount > 0 && (
                <span className="navbar-cart-badge" style={{
                  position: 'absolute',
                  top: '-5px',
                  right: '-5px',
                  backgroundColor: 'hsl(var(--accent))',
                  color: 'white',
                  borderRadius: '50%',
                  width: '20px',
                  height: '20px',
                  fontSize: '0.75rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: '700',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}>
                  {cartItemsCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Tab Selection Navigation */}
        {!layout?.hiddenSections?.includes('navigation_menu') && (
          <div style={{ borderTop: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))' }}>
            <div className="nav-row">
              <button type="button" className="shop-menu-button" data-shop-menu aria-expanded={menuOpen} aria-controls="shop-menu" onClick={() => setMenuOpen(o => !o)}>
                <LayoutGrid size={18} aria-hidden="true" /> Shop <ChevronDown size={16} aria-hidden="true" />
              </button>
              <div className="nav-tabs">
              {(layout.navigationTabs || [
                { id: 'home', label: 'Home', collection: 'home' },
                { id: 'wheelchairs', label: 'Wheelchairs', collection: 'Wheelchairs' },
                { id: 'hospital_bed', label: 'Hospital Bed Collection', collection: 'Hospital Bed' },
                { id: 'walkers_stick', label: 'Walkers & Walkstick Collection', collection: 'Walkers & Walkstick' },
                { id: 'services', label: 'Care Services', collection: 'services' },
                { id: 'blog', label: 'Help & FAQs', collection: 'blog' },
                { id: 'userPortal', label: 'My Account', collection: 'userPortal' }
              ]).map((tab, idx) => {
                let target = tab.collection;
                const labelLower = (tab.label || '').toLowerCase();
                
                // Smart fallback if target is unassigned or still legacy tab.id
                if (!target || target === tab.id) {
                  if (labelLower.includes('hospital bed') || labelLower.includes('bed collection') || labelLower.includes('hospital cot')) {
                    target = 'Hospital Bed';
                  } else if (labelLower.includes('walker') || labelLower.includes('walkstick') || labelLower.includes('walking stick')) {
                    target = 'Walkers & Walkstick';
                  } else if (labelLower.includes('wheelchair')) {
                    target = 'Wheelchairs';
                  } else if (labelLower.includes('services') || labelLower.includes('care services')) {
                    target = 'services';
                  } else if (labelLower.includes('home')) {
                    target = 'home';
                  } else if (labelLower.includes('blog') || labelLower.includes('faq') || labelLower.includes('help')) {
                    target = 'blog';
                  } else if (labelLower.includes('account') || labelLower.includes('userportal')) {
                    target = 'userPortal';
                  } else if (labelLower.includes('all') || labelLower.includes('shop') || labelLower.includes('catalog')) {
                    target = 'All';
                  } else {
                    target = tab.id || 'All';
                  }
                }

                const handleNavClick = () => {
                  setMenuOpen(false);
                  if (target === 'home' || target === 'services' || target === 'blog' || target === 'faq' || target === 'userPortal') setActiveTab(target === 'faq' ? 'blog' : target);
                  else openCollection(target || 'All');
                };

                const isStorePage = target === 'home' || target === 'services' || target === 'blog' || target === 'faq' || target === 'userPortal';

                let isActive = false;
                if (isStorePage) {
                  isActive = activeTab === target || (activeTab === 'blog' && (target === 'faq' || target === 'blog')) || (activeTab === 'faq' && (target === 'faq' || target === 'blog'));
                } else if (activeTab === 'catalog') {
                  const normCurr = collectionLabel(currentCategory || 'All', layout).toLowerCase().replace(/[^a-z0-9]/g, '');
                  const normTgt = collectionLabel(target || 'All', layout).toLowerCase().replace(/[^a-z0-9]/g, '');
                  const normLabel = labelLower.replace(/[^a-z0-9]/g, '');

                  if (normTgt === 'all' || normTgt === 'catalog' || normLabel.includes('allproducts') || normLabel.includes('shopcatalog')) {
                    isActive = normCurr === 'all' || normCurr === 'catalog';
                  } else {
                    isActive = normCurr === normTgt || 
                               (normCurr.length > 3 && normTgt.includes(normCurr)) || 
                               (normTgt.length > 3 && normCurr.includes(normTgt)) ||
                               (normCurr.includes('wheelchair') && (normTgt.includes('wheelchair') || normLabel.includes('wheelchair'))) ||
                               (normCurr.includes('hospitalbed') && (normTgt.includes('hospitalbed') || normLabel.includes('hospitalbed'))) ||
                               (normCurr.includes('walker') && (normTgt.includes('walker') || normLabel.includes('walker')));
                  }
                }

                return (
                  <button
                    key={tab.id || idx}
                    onClick={handleNavClick}
                    style={{
                      padding: '1rem 0.25rem',
                      fontSize: '0.875rem',
                      fontWeight: '600',
                      color: isActive ? 'hsl(var(--primary))' : 'hsl(var(--text-muted))',
                      borderBottom: isActive ? '3px solid hsl(var(--primary))' : '3px solid transparent',
                      transition: 'all var(--transition-fast)',
                      whiteSpace: 'nowrap',
                      textTransform: 'capitalize'
                    }}
                  >
                    {tab.label}
                  </button>
                );
              })}
              </div>
            </div>
          </div>
        )}

      </div>
      {menuOpen && <ShopMenu layout={layout} onClose={() => setMenuOpen(false)} onChoose={openCollection} />}

      {/* Sticky Mobile Bottom Navigation Bar (<768px viewport) */}
      <nav className="mobile-bottom-nav" aria-label="Main" style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        backgroundColor: '#ffffff', borderTop: '1px solid #e2e8f0',
        display: 'flex', justifyContent: 'space-around', alignItems: 'center',
        padding: '0.5rem 0.25rem', zIndex: 999, boxShadow: '0 -4px 12px rgba(0,0,0,0.06)'
      }}>
        <button 
          onClick={() => setActiveTab('home')}
          style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', color: activeTab === 'home' ? 'hsl(var(--primary))' : '#64748b', fontSize: '0.7rem', fontWeight: '600' }}
        >
          <HomeIcon size={20} />
          <span>Home</span>
        </button>

        <button 
          data-shop-menu
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(o => !o)}
          style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', color: activeTab === 'catalog' ? 'hsl(var(--primary))' : '#64748b', fontSize: '0.7rem', fontWeight: '600' }}
        >
          <LayoutGrid size={20} />
          <span>Shop</span>
        </button>

        <button 
          onClick={() => setActiveTab('userPortal')}
          style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', color: activeTab === 'userPortal' ? 'hsl(var(--primary))' : '#64748b', fontSize: '0.7rem', fontWeight: '600' }}
        >
          <User size={20} />
          <span>Account</span>
        </button>

        <button 
          onClick={toggleCartOpen}
          style={{ background: 'none', border: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', color: '#64748b', fontSize: '0.7rem', fontWeight: '600', position: 'relative' }}
        >
          <ShoppingCart size={20} />
          <span>Cart</span>
          {cartItemsCount > 0 && (
            <span style={{
              position: 'absolute', top: '-4px', right: '8px',
              backgroundColor: 'hsl(var(--accent))', color: 'white',
              borderRadius: '50%', width: '16px', height: '16px',
              fontSize: '0.65rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700'
            }}>
              {cartItemsCount}
            </span>
          )}
        </button>
      </nav>
    </header>
  );
}
