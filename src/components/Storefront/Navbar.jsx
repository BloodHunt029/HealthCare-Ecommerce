import React, { useState, useContext, useEffect } from 'react';
import { AppContext } from '../../context/AppContext';
import { isColor, isCurrent, isDark, siteValue, tabPath } from '../../design';
import { ChevronDown, Home as HomeIcon, LayoutGrid, ShoppingCart, User, Phone, ShieldCheck } from 'lucide-react';
import SearchBox from './SearchBox';
import ShopMenu from './ShopMenu';
import SiteLink from './SiteLink';

export default function Navbar({ activeTab, setActiveTab, setSelectedProductId, toggleCartOpen, pageSlug, legalPage }) {
  const { layout, cart, storeSettings } = useContext(AppContext);
  const v = (key) => siteValue(layout, key, storeSettings);
  const barColor = isColor(v('announcementColor')) ? v('announcementColor') : '';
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
      {!layout?.hiddenSections?.includes('announcementBar') && v('announcementBar') && (
        <div className="announcement-bar" data-edit="announcement" style={{ backgroundColor: barColor || 'hsl(var(--primary))', color: barColor && !isDark(barColor) ? '#0f172a' : 'white', fontSize: '0.8rem', padding: '0.4rem 1rem', textAlign: 'center', fontWeight: '500' }}>
          {v('announcementLink') ? <SiteLink to={v('announcementLink')} style={{ textDecoration: 'underline' }}>{v('announcementBar')}</SiteLink> : v('announcementBar')}
        </div>
      )}

      {/* Main Navigation Row */}
      <div style={{ borderBottom: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))' }}>
        <div className="navbar-container" data-edit="header" style={{ maxWidth: '1280px', margin: '0 auto', padding: '1rem 1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1.5rem' }}>
          
          {/* Logo */}
          <button type="button" aria-label={`${v('logoText')}: home page`} className="navbar-logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }} onClick={() => setActiveTab('home')}>
            {v('logoImage') ? <img src={v('logoImage')} alt="" style={{ height: `${Number(v('logoHeight')) || 44}px`, width: 'auto', maxWidth: '240px', objectFit: 'contain' }} /> : (
              <>
                <span style={{ display: 'inline-block', backgroundColor: 'hsl(var(--primary))', color: 'white', borderRadius: '8px', padding: '6px' }}><ShieldCheck size={24} /></span>
                <span style={{ fontSize: '1.4rem', fontWeight: '800', color: 'hsl(var(--primary))', letterSpacing: '-0.03em' }}>{v('logoText')}</span>
              </>
            )}
          </button>

          <SearchBox layout={layout} onProduct={openProduct} onCollection={openCollection} onSearch={search} />

          {/* Support Widget & Action Indicators */}
          <div className="navbar-actions" style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            {v('showCallButton') && <a href={`tel:${storeSettings?.storePhone || '+919342563200'}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', fontWeight: '600', color: 'hsl(var(--text-main))' }} className="navbar-call-btn btn-ghost btn" title="Call Us Support">
              <Phone size={18} style={{ color: 'hsl(var(--primary))' }} />
              <span className="hide-mobile">{storeSettings?.storePhone ? `Call ${storeSettings.storePhone}` : 'Call Support'}</span>
            </a>}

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
            <div className="nav-row" data-edit="menu">
              {v('showShopMenu') && <button type="button" className="shop-menu-button" data-shop-menu aria-expanded={menuOpen} aria-controls="shop-menu" onClick={() => setMenuOpen(o => !o)}>
                <LayoutGrid size={18} aria-hidden="true" /> Shop <ChevronDown size={16} aria-hidden="true" />
              </button>}
              <div className="nav-tabs">
                {(layout.navigationTabs || []).map((tab, i) => {
                  const path = tabPath(tab, layout);
                  const current = isCurrent(path, { tab: activeTab, category: currentCategory, pageSlug, legalPage }, layout);
                  return <SiteLink key={tab.id || i} to={path} className="nav-tab" aria-current={current ? 'page' : undefined} onClick={() => setMenuOpen(false)}>{tab.label}</SiteLink>;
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
