import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { collectionSlug } from '../../routing';
import { ShieldCheck, Truck, RotateCcw, Award, ArrowRight, HelpCircle } from 'lucide-react';
import ProductCard, { ProductGridLoading } from './ProductCard';
import { availableFirst, formatPrice, productsInCollection, imageUrl } from '../../catalog';
import { DEPARTMENTS, collectionLabel } from '../../departments';

export default function Home({ setActiveTab, setSelectedProductId, layoutOverride, isMobileViewport }) {
  const { layout: contextLayout, storeProducts: products, productsLoaded, storeSettings, blogs, faqs } = useContext(AppContext);
  const effectiveLayout = layoutOverride || contextLayout;
  const isMobileView = Boolean(isMobileViewport || effectiveLayout?.isMobileViewport);

  const handleProductClick = (id) => {
    setSelectedProductId(id);
    setActiveTab('catalog');
  };

  // Two saved collections can be names for the same department: show it once
  const uniqueCollections = (list) => list.filter((c, i) => c?.name && list.findIndex(o => collectionLabel(o?.name) === collectionLabel(c.name)) === i);

  const openCollection = (name) => {
    if (typeof window !== 'undefined') window.__pendingCategory = name;
    setSelectedProductId(null);
    setActiveTab('catalog');
    window.dispatchEvent(new CustomEvent('selectCategory', { detail: name }));
  };

  // Dynamic Section Dimension Helper (Length / Width / Height / Padding)
  const getSectionStyles = (secKey, defaultPadY = 64, defaultWidth = 1280, defaultMinH = 0) => {
    let targetCfgKey = secKey;
    if (secKey === 'banner' || secKey === 'slideshow' || secKey === 'confidence_banner') {
      targetCfgKey = 'banner';
    } else if (secKey === 'featured' || secKey === 'featured_collection') {
      targetCfgKey = 'featured';
    }

    const sizes = effectiveLayout?.sectionSizes || {};
    const cfg = sizes[targetCfgKey] || sizes[secKey] || {};
    
    // Vertical padding height (responsive for mobile)
    const padYVal = cfg.paddingY !== undefined ? cfg.paddingY : (typeof defaultPadY === 'number' ? defaultPadY : 64);
    
    // Section minimum height
    const minHVal = cfg.minHeight !== undefined && cfg.minHeight > 0 ? `${cfg.minHeight}px` : (defaultMinH ? `${defaultMinH}px` : 'auto');

    // Container length / max width
    let maxWidthStr = '100%';
    if (cfg.isFullWidth) {
      maxWidthStr = '100%';
    } else if (cfg.width !== undefined) {
      maxWidthStr = typeof cfg.width === 'number' ? `${cfg.width}px` : cfg.width;
    } else if (defaultWidth) {
      maxWidthStr = `${defaultWidth}px`;
    }

    return {
      padding: `clamp(1rem, calc(${padYVal}px * 0.4 + 1vw), ${padYVal}px) clamp(0.75rem, 4vw, 1.5rem)`,
      minHeight: minHVal,
      maxWidth: maxWidthStr,
      rawPadY: padYVal,
      rawMinH: cfg.minHeight || defaultMinH || 0
    };
  };

  // Section Component Map
  const renderSection = (sectionName) => {
    switch (sectionName) {
      case 'hero':
        const heroStyles = getSectionStyles('hero', 64, 800);
        return (
          <section key="hero" className="animate-fade-in" style={{
            background: 'linear-gradient(135deg, hsl(var(--primary) / 0.08) 0%, hsl(var(--secondary)) 100%)',
            padding: heroStyles.padding,
            minHeight: heroStyles.minHeight,
            textAlign: 'center',
            borderBottom: '1px solid hsl(var(--border))'
          }}>
            <div style={{ maxWidth: heroStyles.maxWidth, margin: '0 auto' }}>
              <div className="badge badge-primary" style={{ marginBottom: '1.25rem', fontSize: '0.85rem', padding: '0.5rem 1rem' }}>
                🩺 Trusted Home Patient Care & Medical Supply Partner
              </div>
              <h1 style={{ fontSize: isMobileView ? '2rem' : 'clamp(2rem, 5vw, 3rem)', fontWeight: '800', color: 'hsl(var(--text-main))', marginBottom: '1.5rem', lineHeight: '1.15' }}>
                {effectiveLayout.heroTitle}
              </h1>
              <p style={{ fontSize: '1.125rem', color: 'hsl(var(--text-muted))', marginBottom: '1.75rem', lineHeight: '1.6' }}>
                {effectiveLayout.heroSubtitle}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <button className="btn btn-primary btn-lg" onClick={() => setActiveTab('catalog')} style={{ padding: '0.8rem 2rem', fontSize: '1rem' }}>
                  {effectiveLayout.heroCTA || 'Browse Catalog'} <ArrowRight size={18} />
                </button>
                <button className="btn btn-outline btn-lg" onClick={() => setActiveTab('services')} style={{ padding: '0.8rem 2rem', fontSize: '1rem', backgroundColor: 'hsl(var(--card))' }}>
                  Request Home Setup
                </button>
              </div>
            </div>
          </section>
        );

      case 'trust':
        const trustStyles = getSectionStyles('trust', 32, 1280);
        return (
          <section key="trust" style={{ borderBottom: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--card))', minHeight: trustStyles.minHeight }}>
            <div style={{ maxWidth: trustStyles.maxWidth, margin: '0 auto', padding: trustStyles.padding, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.5rem' }}>
              
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', padding: '0.75rem', borderRadius: '12px' }}>
                  <Truck size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '0.25rem' }}>Express Delivery</h3>
                  <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))' }}>Same-day shipping & setup for beds and heavy items in Chennai.</p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ backgroundColor: 'hsl(var(--accent) / 0.1)', color: 'hsl(var(--accent))', padding: '0.75rem', borderRadius: '12px' }}>
                  <RotateCcw size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '0.25rem' }}>7-Day Easy Returns</h3>
                  <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))' }}>Hassle-free return collection if you are not fully satisfied with your purchase.</p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', padding: '0.75rem', borderRadius: '12px' }}>
                  <ShieldCheck size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '0.25rem' }}>Help Choosing</h3>
                  <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))' }}>Call or WhatsApp our team for advice before you buy.</p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
                <div style={{ backgroundColor: 'hsl(var(--primary) / 0.1)', color: 'hsl(var(--primary))', padding: '0.75rem', borderRadius: '12px' }}>
                  <Award size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: '700', marginBottom: '0.25rem' }}>GST Compliant</h3>
                  <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))' }}>Submit company details at checkout to claim GST tax credits.</p>
                </div>
              </div>

            </div>
          </section>
        );

      case 'collections':
        // The collections staff chose come first, then every other department that has products.
        // Services have their own page and button.
        const collectionsToDisplay = uniqueCollections([
          ...(effectiveLayout.collectionsList || []),
          ...DEPARTMENTS.filter(d => d.cover).map(d => ({ name: d.name }))
        ]).map(col => {
          const items = availableFirst(productsInCollection(products, col.name));
          const cover = DEPARTMENTS.find(d => d.name === collectionLabel(col.name))?.cover;
          // Stock photos don't show what's in the collection: use one of its products instead
          const ownPhoto = col.image && !col.image.includes('images.unsplash.com') ? col.image : null;
          return { name: col.name, count: items.length, picture: ownPhoto || (items.find(p => cover?.test(p.title)) || items[0])?.image };
        }).filter(col => col.count > 0 || !productsLoaded);
        const collectionsStyles = getSectionStyles('collections', 64, 1280);

        return (
          <section key="collections" style={{ padding: collectionsStyles.padding, minHeight: collectionsStyles.minHeight }}>
            <div style={{ maxWidth: collectionsStyles.maxWidth, margin: '0 auto' }}>
            {/* Header row */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: 'hsl(var(--text-main))' }}>Shop by category</h2>
              <button 
                onClick={() => setActiveTab('catalog')} 
                className="link-button"
              >
                View all
              </button>
            </div>
            
            <div className={`department-grid${isMobileView ? ' compact' : ''}`}>
              {collectionsToDisplay.map(col => (
                <a
                  key={col.name}
                  className="department-tile"
                  href={`/collections/${encodeURIComponent(collectionSlug(col.name, effectiveLayout))}`}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser open a new tab
                    e.preventDefault();
                    openCollection(col.name);
                  }}
                >
                  <span className="department-photo">
                    {col.picture && <img src={imageUrl(col.picture, 300)} alt="" loading="lazy" decoding="async" width="150" height="150" />}
                  </span>
                  <span className="department-name">{collectionLabel(col.name)}</span>
                </a>
              ))}
            </div>
            </div>
          </section>
        );

      case 'banner':
      case 'slideshow':
      case 'confidence_banner':
        const bannerStyles = getSectionStyles('banner', 32, 1280);
        // Without a banner picture of the store's own, show two real products instead of a stock photo
        const bannerProducts = effectiveLayout.bannerImage ? [] : ['Hospital Beds & Mattresses', 'Wheelchairs']
          .map(name => {
            const items = availableFirst(productsInCollection(products, name));
            const cover = DEPARTMENTS.find(d => d.name === name).cover;
            return items.find(p => cover.test(p.title)) || items[0];
          }).filter(Boolean);
        return (
          <section key={sectionName} style={{ borderBottom: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--background))', minHeight: bannerStyles.minHeight }}>
            <div style={{ maxWidth: bannerStyles.maxWidth, margin: '0 auto', padding: bannerStyles.padding }}>
              {/* Confidence Promo Slider Banner */}
              <div style={{
                position: 'relative',
                borderRadius: 'var(--radius-lg)',
                overflow: 'hidden',
                backgroundImage: effectiveLayout.bannerImage ? `url(${effectiveLayout.bannerImage})` : 'linear-gradient(120deg, #0f4f47 0%, #1a7f72 100%)',
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                minHeight: '280px',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1.75rem',
                padding: 'clamp(1.5rem, 5vw, 3rem)',
                boxShadow: 'var(--shadow-lg)'
              }}>
                {/* Dark overlay gradient, so the text is readable over a photo */}
                {effectiveLayout.bannerImage && <div style={{
                  position: 'absolute',
                  top: 0, left: 0, right: 0, bottom: 0,
                  background: 'linear-gradient(90deg, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.7) 40%, rgba(0,0,0,0.1) 100%)',
                  zIndex: 1
                }}></div>}

                {/* Text content */}
                <div style={{ position: 'relative', zIndex: 2, flex: '1 1 300px', maxWidth: '650px', color: 'white' }} className="animate-fade-in">
                  <h2 style={{ 
                    fontSize: isMobileView ? '1.6rem' : 'clamp(1.6rem, 4vw, 2.5rem)', 
                    fontWeight: '800', 
                    letterSpacing: '0.02em', 
                    marginBottom: '1rem', 
                    lineHeight: '1.2',
                    color: 'white'
                  }}>
                    {effectiveLayout.bannerTitle || 'Clinical Grade Medical Equipment Delivered to Your Door'}
                  </h2>
                  <p style={{ 
                    fontSize: '1.1rem', 
                    opacity: 0.9, 
                    lineHeight: '1.5', 
                    marginBottom: '2rem',
                    fontWeight: '500'
                  }}>
                    {effectiveLayout.bannerSubtitle || 'Patient cots, wheelchairs, oxygen concentrators and home-care supplies, delivered in Chennai.'}
                  </p>
                  <button 
                    className="btn btn-accent" 
                    onClick={() => setActiveTab('catalog')} 
                    style={{ padding: '0.75rem 1.5rem', fontWeight: '700' }}
                  >
                    Shop Now
                  </button>
                </div>

                {bannerProducts.length > 0 && (
                  <div className="banner-products">
                    {bannerProducts.map(p => (
                      <button key={p.id} type="button" onClick={() => handleProductClick(p.id)}>
                        <img src={imageUrl(p.image, 400)} alt="" loading="lazy" decoding="async" width="200" height="200" />
                        <span>{p.title}</span>
                        <strong>{formatPrice(p.price)}</strong>
                      </button>
                    ))}
                  </div>
                )}

              </div>
            </div>
          </section>
        );

      case 'featured':
        // One row per collection set up in the admin, skipping any with nothing in it
        const featuredCollectionsData = (effectiveLayout.collectionsList?.length ? effectiveLayout.collectionsList : [{ name: 'Hospital Bed' }, { name: 'Wheelchairs' }, { name: 'Walkers & Walkstick' }])
          .filter((c, i, list) => uniqueCollections(list).includes(c))
          .map(col => ({ name: col.name, productsList: availableFirst(productsInCollection(products, col.name)).slice(0, 4) }))
          // A row that can't be filled looks broken
          .filter(col => col.productsList.length === 4)
          .slice(0, 3);
        if (productsLoaded && featuredCollectionsData.length === 0) return null;
        const featuredStyles = getSectionStyles('featured', 64, 1280);

        return (
          <section key="featured" style={{ display: 'flex', flexDirection: 'column', gap: '3rem', padding: featuredStyles.padding, minHeight: featuredStyles.minHeight, backgroundColor: 'hsl(var(--text-muted-light) / 0.2)' }}>
            {!productsLoaded && (
              <div style={{ maxWidth: featuredStyles.maxWidth, margin: '0 auto', width: '100%' }}><ProductGridLoading count={4} /></div>
            )}
            {featuredCollectionsData.map(col => (
              <div key={col.name} style={{ maxWidth: featuredStyles.maxWidth, margin: '0 auto', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', gap: '1rem' }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: '800', color: 'hsl(var(--text-main))', textTransform: 'capitalize' }}>{collectionLabel(col.name)}</h2>
                  <button type="button" className="link-button" onClick={() => openCollection(col.name)} aria-label={`View all ${collectionLabel(col.name)}`}>
                    View all
                  </button>
                </div>
                <div className="product-grid">
                  {col.productsList.map(p => <ProductCard key={p.id} product={p} onOpen={handleProductClick} />)}
                </div>
              </div>
            ))}
          </section>
        );

      case 'video':
        const getYouTubeId = (url) => {
          if (!url) return null;
          const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
          const match = url.match(regExp);
          return (match && match[2].length === 11) ? match[2] : null;
        };
        const youtubeId = getYouTubeId(effectiveLayout.promoVideoUrl);
        if (!youtubeId) return null;
        const videoStyles = getSectionStyles('video', 48, 800);
        return (
          <section key="video" style={{ padding: videoStyles.padding, minHeight: videoStyles.minHeight, maxWidth: videoStyles.maxWidth, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <h2 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.5rem', color: 'hsl(var(--text-main))' }}>Product Showcase & Care Instructions</h2>
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>Watch detailed video manuals and step-by-step assembly guides for home care equipment.</p>
            </div>
            <div style={{
              position: 'relative',
              paddingBottom: '56.25%', // 16:9 ratio
              height: 0,
              overflow: 'hidden',
              borderRadius: '12px',
              boxShadow: 'var(--shadow-lg)',
              backgroundColor: '#000000',
              border: '1px solid hsl(var(--border))'
            }}>
              <iframe
                src={`https://www.youtube.com/embed/${youtubeId}`}
                title="Product Showcase & Care Instructions"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: '100%',
                  border: 'none'
                }}
              ></iframe>
            </div>
          </section>
        );

      case 'blog':
        if (!effectiveLayout.showBlogPreview && effectiveLayout.showBlogPreview !== undefined) return null;
        const blogStyles = getSectionStyles('blog', 64, 1280);
        return (
          <section key="blog" style={{ padding: blogStyles.padding, minHeight: blogStyles.minHeight }}>
            <div style={{ maxWidth: blogStyles.maxWidth, margin: '0 auto' }}>
              <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>Caregiver Guides & Health Tips</h2>
                <p style={{ color: 'hsl(var(--text-muted))' }}>Empowering families managing patient care and recovery at home.</p>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '1.5rem' }}>
                {blogs.map(post => (
                  <div key={post.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                      <span className="badge badge-secondary">{post.category}</span>
                      <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>{post.date}</span>
                    </div>
                    <h3 style={{ fontSize: '1.2rem', fontWeight: '700', marginBottom: '0.75rem', color: 'hsl(var(--text-main))' }}>{post.title}</h3>
                    <p style={{ fontSize: '0.875rem', color: 'hsl(var(--text-muted))', flex: 1, marginBottom: '1.5rem' }}>{post.summary}</p>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem' }}>
                      <span style={{ fontSize: '0.75rem', color: 'hsl(var(--text-main))', fontWeight: '600' }}>By {post.author}</span>
                      <button onClick={() => setActiveTab('blog')} style={{ color: 'hsl(var(--primary))', fontSize: '0.85rem', fontWeight: '700', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        Read Article <ArrowRight size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'faq':
        const faqStyles = getSectionStyles('faq', 64, 850);
        return (
          <section key="faq" style={{ padding: faqStyles.padding, minHeight: faqStyles.minHeight, backgroundColor: 'hsl(var(--card))', borderTop: '1px solid hsl(var(--border))', borderBottom: '1px solid hsl(var(--border))' }}>
            <div style={{ maxWidth: faqStyles.maxWidth, margin: '0 auto', textAlign: 'center' }}>
              <span className="badge badge-accent" style={{ marginBottom: '0.75rem', display: 'inline-block' }}>Help Desk & FAQs</span>
              <h2 style={{ fontSize: 'clamp(1.5rem, 4vw, 2rem)', fontWeight: '800', marginBottom: '0.5rem', color: 'hsl(var(--text-main))' }}>
                Frequently Asked Questions
              </h2>
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '1rem', marginBottom: '2.5rem', maxWidth: '600px', margin: '0 auto 2.5rem auto', lineHeight: '1.5' }}>
                Quick answers about delivery, setup and orders.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', textAlign: 'left' }}>
                {faqs.slice(0, 4).map(faq => (
                  <div 
                    key={faq.id} 
                    style={{ 
                      borderRadius: '12px', 
                      border: '1px solid hsl(var(--border))', 
                      backgroundColor: 'hsl(var(--background))', 
                      padding: '1.25rem 1.5rem',
                      boxShadow: 'var(--shadow-sm)',
                      transition: 'all 0.2s ease-in-out'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'hsl(var(--text-main))', display: 'flex', alignItems: 'center', gap: '0.6rem', margin: 0 }}>
                        <HelpCircle size={18} style={{ color: 'hsl(var(--primary))', flexShrink: 0 }} /> 
                        {faq.question}
                      </h3>
                      {faq.category && (
                        <span className="badge badge-primary">{faq.category}</span>
                      )}
                    </div>
                    <p style={{ fontSize: '0.9rem', color: 'hsl(var(--text-muted))', margin: 0, lineHeight: '1.6', paddingLeft: '1.75rem' }}>
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '2.5rem', display: 'flex', justifyContent: 'center' }}>
                <button 
                  className="btn btn-primary btn-lg" 
                  onClick={() => setActiveTab('faq')}
                  style={{ padding: '0.75rem 2rem', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                >
                  Explore All FAQs & Help Desk <ArrowRight size={18} />
                </button>
              </div>
            </div>
          </section>
        );

      case 'cta':
        return (
          <section key="cta" style={{
            background: 'linear-gradient(135deg, hsl(var(--primary)) 0%, hsl(var(--primary-h) 80% 20%) 100%)',
            color: 'white',
            padding: '4rem 1.5rem',
            textAlign: 'center'
          }}>
            <div style={{ maxWidth: '700px', margin: '0 auto' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '1rem' }}>Need Consultation Choosing Equipment?</h2>
              <p style={{ fontSize: '1rem', opacity: 0.9, marginBottom: '2rem' }}>
                Unsure if a manual or electric hospital bed is right? Speak to our home care advisor. We will assess physical requirements and suggest correct options.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <a href={`tel:${(storeSettings?.storePhone || '+919342563200').replace(/[^\d+]/g, '')}`} className="btn btn-accent" style={{ padding: '0.8rem 2rem' }}>
                  Call Support Advisor
                </a>
                <button className="btn btn-outline" onClick={() => setActiveTab('services')} style={{ border: '1px solid white', color: 'white', padding: '0.8rem 2rem' }}>
                  Request Home Visit
                </button>
              </div>
            </div>
          </section>
        );

      case 'image_banner':
        return (
          <section key="image_banner" className="animate-fade-in" style={{
            position: 'relative',
            backgroundImage: `url(${effectiveLayout.imageBannerImage || 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=1200'})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            minHeight: '400px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '3rem 1.5rem',
            color: 'white',
            textAlign: 'center'
          }}>
            <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15, 23, 42, 0.75)', zIndex: 1 }}></div>
            <div style={{ position: 'relative', zIndex: 2, maxWidth: '800px' }}>
              <h2 style={{ fontSize: '2.25rem', fontWeight: '800', marginBottom: '1rem', color: 'white', letterSpacing: '0.02em' }}>
                {effectiveLayout.imageBannerTitle || 'PREMIUM CLINICAL SOLUTIONS FOR HOME CARE'}
              </h2>
              <p style={{ fontSize: '1.1rem', opacity: 0.9, lineHeight: '1.6', marginBottom: '2rem' }}>
                {effectiveLayout.imageBannerSubtitle || 'Engineered for therapeutic comfort. Explore orthopedic braces, diagnostic kits, and patient-ready surgical supplies.'}
              </p>
              <button className="btn btn-accent btn-lg" onClick={() => setActiveTab('catalog')} style={{ padding: '0.75rem 2rem' }}>
                Explore Products
              </button>
            </div>
          </section>
        );

      case 'collection_with_image': {
        const targetCategory = effectiveLayout.colWithImageCategory || 'Mobility Aid';
        const filteredProds = productsInCollection(products, targetCategory).slice(0, 2);
        const colImgStyles = getSectionStyles('collection_with_image', 64, 1280);
        return (
          <section key="collection_with_image" style={{ padding: colImgStyles.padding, minHeight: colImgStyles.minHeight, maxWidth: colImgStyles.maxWidth, margin: '0 auto' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '3rem', alignItems: 'center' }}>
              <div style={{ position: 'relative', borderRadius: '16px', overflow: 'hidden', boxShadow: 'var(--shadow-lg)', height: '400px' }}>
                <img 
                  src={effectiveLayout.colWithImageImage || 'https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?w=600'} 
                  alt="Collection spotlight" 
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                />
                <div style={{ position: 'absolute', bottom: '20px', left: '20px', backgroundColor: 'rgba(255,255,255,0.95)', padding: '0.5rem 1rem', borderRadius: '8px', fontWeight: '800', fontSize: '0.85rem', color: 'hsl(var(--primary))' }}>
                  Spotlight Category
                </div>
              </div>
              <div>
                <h2 style={{ fontSize: '2.25rem', fontWeight: '800', marginBottom: '1rem', color: 'hsl(var(--text-main))', lineHeight: '1.2' }}>
                  {effectiveLayout.colWithImageTitle || 'Specialized Rehabilitation Products'}
                </h2>
                <p style={{ color: 'hsl(var(--text-muted))', fontSize: '1rem', marginBottom: '2rem', lineHeight: '1.6' }}>
                  View top rated equipment under <strong>{targetCategory}</strong> curated by our medical panel for patient care safety and high recovery compliance.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
                  {filteredProds.map(p => (
                    <div 
                      key={p.id} 
                      onClick={() => handleProductClick(p.id)}
                      style={{ display: 'flex', alignItems: 'center', gap: '1rem', borderBottom: '1px solid hsl(var(--border))', paddingBottom: '0.75rem', cursor: 'pointer' }}
                    >
                      <img src={p.image} alt={p.title} style={{ width: '50px', height: '50px', objectFit: 'contain', borderRadius: '6px', backgroundColor: '#f8fafc', border: '1px solid hsl(var(--border))' }} />
                      <div style={{ flex: 1 }}>
                        <h4 style={{ fontSize: '0.9rem', fontWeight: '700' }}>{p.title}</h4>
                        <span style={{ fontSize: '0.85rem', fontWeight: '700', color: 'hsl(var(--primary))' }}>₹{p.price.toLocaleString('en-IN')}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <button 
                  className="btn btn-outline" 
                  onClick={() => {
                    if (typeof window !== 'undefined') window.__pendingCategory = targetCategory;
                    setSelectedProductId(null);
                    setActiveTab('catalog');
                    window.dispatchEvent(new CustomEvent('selectCategory', { detail: targetCategory }));
                  }}
                >
                  View Full Category
                </button>
              </div>
            </div>
          </section>
        );
      }

      case 'logo_list':
        const defaultLogos = effectiveLayout.logoList || [];
        return (
          <section key="logo_list" style={{ backgroundColor: 'hsl(var(--secondary) / 0.15)', padding: '2.5rem 1.5rem', borderTop: '1px solid hsl(var(--border))', borderBottom: '1px solid hsl(var(--border))' }}>
            <div style={{ maxWidth: '1280px', margin: '0 auto', textAlign: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: '700', color: 'hsl(var(--text-muted))', textTransform: 'uppercase', letterSpacing: '0.1em', display: 'block', marginBottom: '1.5rem' }}>
                Brands we stock
              </span>
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '3rem', flexWrap: 'wrap', opacity: 0.7 }}>
                {defaultLogos.map((url, i) => (
                  <img key={i} src={url} alt={`Partner brand ${i+1}`} style={{ height: '40px', objectFit: 'contain', filter: 'grayscale(100%)' }} />
                ))}
              </div>
            </div>
          </section>
        );

      case 'rich_text':
        return (
          <section key="rich_text" style={{ padding: '4rem 1.5rem', backgroundColor: 'hsl(var(--card))', borderBottom: '1px solid hsl(var(--border))', textAlign: 'center' }}>
            <div style={{ maxWidth: '800px', margin: '0 auto' }}>
              <h2 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '1rem', color: 'hsl(var(--text-main))' }}>
                {effectiveLayout.richTextHeading || 'Patient safety is our primary focus.'}
              </h2>
              <p style={{ fontSize: '1.05rem', color: 'hsl(var(--text-muted))', lineHeight: '1.7', margin: 0 }}>
                {effectiveLayout.richTextBody || 'All our diagnostic monitors, wheelchairs, and recovery beds undergo clinical grade sterilization processes before dispatch.'}
              </p>
            </div>
          </section>
        );

      default:
        // Dynamic fallback for any future custom section created in Online Store Editor
        const customStyles = getSectionStyles(sectionName, 48, 1280);
        const formattedTitle = sectionName.charAt(0).toUpperCase() + sectionName.slice(1).replace(/[-_]/g, ' ');
        return (
          <section key={sectionName} style={{ padding: customStyles.padding, minHeight: customStyles.minHeight, borderBottom: '1px solid hsl(var(--border))', backgroundColor: 'hsl(var(--background))' }}>
            <div style={{ maxWidth: customStyles.maxWidth, margin: '0 auto', textAlign: 'center' }}>
              <div className="badge badge-primary" style={{ marginBottom: '1rem' }}>{formattedTitle}</div>
              <h2 style={{ fontSize: '1.75rem', fontWeight: '800', marginBottom: '0.75rem', color: 'hsl(var(--text-main))' }}>
                {effectiveLayout[`${sectionName}_title`] || `${formattedTitle} Section`}
              </h2>
              <p style={{ color: 'hsl(var(--text-muted))', maxWidth: '650px', margin: '0 auto', fontSize: '0.95rem', lineHeight: '1.6' }}>
                {effectiveLayout[`${sectionName}_body`] || `Explore our high quality clinical healthcare solutions and equipment offerings.`}
              </p>
            </div>
          </section>
        );
    }
  };

  const visibleSections = (effectiveLayout.sectionsOrder || []).filter(sec => !(effectiveLayout.hiddenSections || []).includes(sec));

  return (
    <div style={{ flex: 1 }}>
      {visibleSections.map(section => renderSection(section))}
    </div>
  );
}
