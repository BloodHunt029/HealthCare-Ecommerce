import React, { useContext, useState, useEffect } from 'react';
import { AppContext } from '../../context/AppContext';
import { Truck, HelpCircle, Phone, ArrowLeft, Search, ShoppingBag, Zap, Heart, Share2, Copy, Check, MapPin, MessageSquare } from 'lucide-react';
import ProductCard from './ProductCard';
import RichText from './RichText';
import { availableFirst, categoryLabel, discountPercent, imageUrl } from '../../catalog';
import { departmentsOf } from '../../departments';
import { findCollection } from '../../collections';
import { productHighlights } from '../../highlights';
import { productQuestion, whatsappHref } from '../../contact';
import { canBackorder, cartItemKey, maxQuantity } from '../../cart';

// Filler the CSV importer used to add to every product; says nothing about the item
const FILLER_SPECS = ['high clinical grade durability', 'certified patient safety'];

export default function PDP({ productId, setSelectedProductId, setActiveTab }) {
  const { storeProducts: products, catalogSettled, cart, addToCart, updateCartQty, wishlist, toggleWishlist, storeSettings, layout, showToast } = useContext(AppContext);
  const [product, setProduct] = useState(null);
  
  // States
  const [quantity, setQuantity] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState('');
  const [activeTabTab, setActiveTabTab] = useState('description'); // description | specs | video | qa
  const [copiedLink, setCopiedLink] = useState(false);

  // Pincode Estimator State
  const [checkPincode, setCheckPincode] = useState('');
  const [pincodeResult, setPincodeResult] = useState({ checked: false });

  // Interactive Lens Zoom and Gallery states
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  // Sticky bar state
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 350) {
        setShowStickyBar(true);
      } else {
        setShowStickyBar(false);
      }
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Show the product, and keep it current while it is open
  useEffect(() => {
    setProduct(products.find(p => p.id === productId) || null); // null once it is taken off sale
  }, [productId, products]);

  // A different product starts with fresh choices; a price or stock update keeps them
  const productKnown = !!product;
  useEffect(() => {
    const found = products.find(p => p.id === productId);
    if (found) {
      if (found.category === 'Home Care' && found.title.includes('Diapers')) {
        setSelectedVariant('Large (L)');
      } else {
        setSelectedVariant('');
      }
      setQuantity(1);
      setActiveImageIndex(0);
      setActiveTabTab('description');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productId, productKnown]);

  // Listen for custom selection event from suggestions
  useEffect(() => {
    const handleSelect = (e) => {
      const found = products.find(p => p.id === e.detail);
      if (found) {
        setProduct(found);
          setSelectedProductId(e.detail);
        setActiveImageIndex(0);
      }
    };
    window.addEventListener('selectProduct', handleSelect);
    return () => window.removeEventListener('selectProduct', handleSelect);
  }, [products, setSelectedProductId]);

  if (!product) {
    return (
      <div className="cart-empty" role="status">
        <p>{catalogSettled ? 'This product is no longer available.' : 'Loading…'}</p>
        <button type="button" className="btn btn-primary" onClick={() => setSelectedProductId(null)}>Browse products</button>
      </div>
    );
  }

  // Calculate pricing based on options
  const activePrice = product.price;

  const inCart = cart.filter(i => i.id === product.id).reduce((n, i) => n + i.qty, 0);
  const canAdd = Math.max(0, maxQuantity(product) - inCart);

  const cartItem = {
    id: product.id,
    title: product.title,
    price: activePrice,
    type: 'buy',
    qty: quantity,
    image: product.image,
    variant: selectedVariant || null,
    rentDuration: null,
    securityDeposit: 0
  };

  // Straight to checkout with the chosen quantity. Pressing it again after going back must not add more.
  const handleBuyNow = () => {
    const key = cartItemKey(cartItem);
    const same = cart.find(i => cartItemKey(i) === key);
    const most = maxQuantity(product) - inCart + (same?.qty || 0); // other sizes share the stock
    if (quantity > most) {
      showToast(most > 0 ? `You can buy at most ${most} of this` : `All ${maxQuantity(product)} in stock are already in your cart`, 'info');
      setQuantity(Math.max(1, most));
      return;
    }
    if (same) updateCartQty(key, quantity);
    else addToCart(cartItem);
    setActiveTab('checkout');
  };

  const handleAddToCart = () => {
    if (quantity > canAdd) {
      showToast(canBackorder(product) ? `At most ${maxQuantity(product)} per order` : canAdd === 0 ? `All ${maxQuantity(product)} in stock are already in your cart` : `Only ${canAdd} more in stock`, 'info');
      setQuantity(Math.max(1, canAdd));
      return;
    }
    addToCart(cartItem);
    showToast(`Added ${quantity} to cart`, 'success');
  };

  // Magnifier Zoom Handlers
  const handleMouseMove = (e) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - left) / width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - top) / height) * 100));
    setZoomPos({ x, y });
    setIsZoomed(true);
  };

  const handleMouseLeave = () => {
    setIsZoomed(false);
  };

  const discountPct = discountPercent(product);
  const department = departmentsOf(product).find(d => findCollection(d, layout));
  const category = department ? findCollection(department, layout).name : categoryLabel(product.category);
  const phoneHref = `tel:${(storeSettings?.storePhone || '+919342563200').replace(/[^\d+]/g, '')}`;
  const canBuy = maxQuantity(product) > 0;
  const onBackorder = canBackorder(product) && product.stock <= 0;

  const highlights = productHighlights(product);

  const specLines = String(product.specificationsText || '').split('\n')
    .map(l => l.replace(/^[•\-*\s]+/, '').trim())
    .filter(l => l && !FILLER_SPECS.includes(l.toLowerCase()));
  const hasSpecs = specLines.length > 0 || product.specifications?.length > 0;
  const tabs = [
    product.description && { id: 'description', label: 'Description' },
    hasSpecs && { id: 'specs', label: 'Specifications' },
    product.videoUrl && { id: 'video', label: 'Video' },
    product.qa?.length > 0 && { id: 'qa', label: 'Questions' }
  ].filter(Boolean);
  const shownTab = tabs.some(t => t.id === activeTabTab) ? activeTabTab : tabs[0]?.id;

  // Similar items: same department, most words of the title in common first
  const titleWords = (p) => new Set(p.title.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 3));
  const words = titleWords(product);
  const inCommon = (p) => [...titleWords(p)].filter(w => words.has(w)).length;
  const related = availableFirst(products
    .filter(p => p.id !== product.id && department && departmentsOf(p).includes(department))
    .map(p => [p, inCommon(p)])
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p)).slice(0, 4);

  // Product Gallery Thumbnails
  const galleryImages = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image];

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', flex: 1 }} className="pdp-container animate-fade-in">
      
      {/* Back to catalog breadcrumb */}
      <button 
        onClick={() => setSelectedProductId(null)} 
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600', color: 'hsl(var(--primary))', marginBottom: '1.5rem', fontSize: '0.875rem' }}
        className="btn btn-ghost"
      >
        <ArrowLeft size={16} /> Back to Catalog
      </button>

      {/* Main product box */}
      <div className="pdp-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '3rem', marginBottom: '3rem' }}>
        
        {/* Left Column: Image Gallery + Cursor Zoom */}
        <div className="pdp-gallery-container" style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center' }}>
          
          {/* Main Interactive Zoom Box (Centered) */}
          <div 
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="pdp-main-img-box"
            style={{
              width: '100%',
              maxWidth: '500px',
              height: '400px',
              border: '1px solid hsl(var(--border))',
              borderRadius: '12px',
              overflow: 'hidden',
              backgroundColor: 'white',
              position: 'relative',
              cursor: 'zoom-in',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto'
            }}
          >
            <img 
              src={imageUrl(galleryImages[activeImageIndex] || product.image, 1000)} 
              alt={product.title} 
              style={{
                maxWidth: '90%',
                maxHeight: '90%',
                objectFit: 'contain',
                transition: isZoomed ? 'transform 0.08s ease-out' : 'transform 0.25s ease-out',
                transform: isZoomed ? 'scale(2.2)' : 'scale(1)',
                transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`
              }} 
            />
          </div>

          {/* Gallery Thumbnails Row (Centered Directly Underneath Main Image) */}
          {galleryImages.length > 1 && (
            <div className="pdp-thumbnails-row" style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', width: '100%', marginTop: '0.25rem' }}>
              {galleryImages.map((imgUrl, i) => (
                <div 
                  key={i}
                  onClick={() => setActiveImageIndex(i)}
                  className={`pdp-thumbnail-item ${activeImageIndex === i ? 'active' : ''}`}
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    border: activeImageIndex === i ? '2px solid hsl(var(--primary))' : '1px solid hsl(var(--border))',
                    cursor: 'pointer',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: activeImageIndex === i ? '0 0 0 2px hsl(var(--primary) / 0.2)' : 'none',
                    transition: 'all 0.2s ease-in-out'
                  }}
                >
                  <img 
                    src={imageUrl(imgUrl, 150)} 
                    alt={`Thumbnail ${i + 1}`} 
                    style={{ maxWidth: '92%', maxHeight: '92%', objectFit: 'contain' }} 
                  />
                </div>
              ))}
            </div>
          )}

          <div className="pdp-zoom-hint">
            <Search size={14} aria-hidden="true" /> Hover over the image to zoom
          </div>

        </div>

        {/* Right Column: Purchasing details */}
        <div>
          <div style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', fontWeight: '600', textTransform: 'uppercase', marginBottom: '0.5rem' }}>
            {[product.brand, category].filter(Boolean).join(' • ')}
          </div>
          <h1 className="pdp-title" style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '1.25rem' }}>{product.title}</h1>

          {/* Pricing Box */}
          <div className="card" style={{ padding: '1.25rem', borderLeft: '4px solid hsl(var(--primary))', marginBottom: '1.5rem' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem' }}>
                <span style={{ fontSize: '2rem', fontWeight: '800', color: 'hsl(var(--text-main))' }}>₹{product.price.toLocaleString('en-IN')}</span>
                {product.mrp > product.price && (
                  <span style={{ color: 'hsl(var(--text-muted))', textDecoration: 'line-through' }}>MRP ₹{product.mrp.toLocaleString('en-IN')}</span>
                )}
              </div>
              <div style={{ fontSize: '0.85rem', color: 'hsl(var(--success))', fontWeight: '600', marginTop: '0.25rem' }}>
                {discountPct > 0 && `You save ₹${(product.mrp - product.price).toLocaleString('en-IN')} (${discountPct}% off)`}
              </div>
            </div>
          </div>

          {highlights.length > 0 && (
            <dl className="pdp-highlights" aria-label="Key facts">
              {highlights.map(h => <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>)}
            </dl>
          )}

          {/* Variants Selector */}
          {product.category === 'Home Care' && product.title.includes('Diapers') && (
            <div className="form-group">
              <span className="form-label">Select Diaper Size:</span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {['Medium (M) - 30-45"', 'Large (L) - 40-55"', 'Extra Large (XL)'].map(sz => (
                  <button 
                    key={sz} 
                    className={`btn ${selectedVariant.includes(sz.substring(0,6)) ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '0.5rem 1rem', fontSize: '0.8rem' }}
                    onClick={() => setSelectedVariant(sz)}
                  >
                    {sz.split(' - ')[0]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pincode Serviceability Estimator */}
          <div className="card" style={{ padding: '1rem', marginBottom: '1.5rem', backgroundColor: '#f8fafc', border: '1px dashed #cbd5e1' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: '700', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={16} style={{ color: 'hsl(var(--primary))' }} /> Check delivery to your pincode
              </span>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input 
                type="text"
                inputMode="numeric"
                maxLength={6}
                aria-label="Delivery pincode"
                value={checkPincode}
                onChange={(e) => { setCheckPincode(e.target.value.replace(/\D/g, '')); setPincodeResult({ checked: false }); }}
                placeholder="e.g. 600089"
                style={{ padding: '0.4rem 0.75rem', borderRadius: '6px', border: '1px solid hsl(var(--border))', fontSize: '0.85rem', width: '160px' }}
              />
              <button 
                className="btn btn-secondary" 
                style={{ padding: '0.4rem 0.85rem', fontSize: '0.8rem' }}
                onClick={() => {
                  const p = checkPincode.trim();
                  if (!/^[1-9]\d{5}$/.test(p)) {
                    setPincodeResult({ checked: true, isChennai: false, text: 'Enter a 6-digit pincode.' });
                    return;
                  }
                  if (p.startsWith('600') || p.startsWith('601')) {
                    setPincodeResult({ checked: true, isChennai: true, text: '⚡ Express Same-Day / 24-hr Setup Available in Chennai Hub!' });
                  } else {
                    setPincodeResult({ checked: true, isChennai: false, text: '🚚 Standard Insured Pan-India Shipping (3-5 Business Days)' });
                  }
                }}
              >
                Check
              </button>
            </div>
            {pincodeResult.checked && (
              <div role="status" style={{ marginTop: '0.6rem', fontSize: '0.85rem', color: pincodeResult.isChennai ? 'hsl(var(--primary))' : '#475569', fontWeight: '600' }}>
                {pincodeResult.text}
              </div>
            )}
          </div>

          {/* Delivery & Stock availability info */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', fontSize: '0.85rem' }}>
            <div>
              Status: {onBackorder ? (
                <span style={{ color: 'hsl(var(--primary))', fontWeight: '700' }}>Available on backorder. We will confirm the delivery date.</span>
              ) : canBuy ? (
                <span style={{ color: 'hsl(var(--success))', fontWeight: '700' }}>In stock{product.stock <= 5 ? ` (only ${product.stock} left)` : ''}</span>
              ) : (
                <span style={{ color: 'hsl(var(--destructive))', fontWeight: '700' }}>Out of Stock</span>
              )}
            </div>
            <div style={{ color: 'hsl(var(--text-muted))', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <Truck size={14} /> GST Included
            </div>
          </div>

          {/* CTA Row */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid hsl(var(--border))', borderRadius: '8px', overflow: 'hidden' }}>
              <button 
                aria-label="Decrease quantity"
                onClick={() => setQuantity(q => Math.max(1, q - 1))}
                style={{ padding: '0.5rem 1rem', borderRight: '1px solid hsl(var(--border))', fontWeight: '700' }}
                className="btn-ghost"
              >
                <span aria-hidden="true">−</span>
              </button>
              <span style={{ padding: '0.5rem 1rem', minWidth: '40px', textAlign: 'center', fontWeight: '700' }}>{quantity}</span>
              <button 
                aria-label="Increase quantity"
                disabled={quantity >= maxQuantity(product)}
                onClick={() => setQuantity(q => q + 1)}
                style={{ padding: '0.5rem 1rem', borderLeft: '1px solid hsl(var(--border))', fontWeight: '700' }}
                className="btn-ghost"
              >
                +
              </button>
            </div>

            <button 
              className={`btn ${canBuy ? 'btn-outline' : 'btn-primary'}`}
              style={{ flex: 1, padding: '0.75rem 1rem', whiteSpace: 'nowrap' }}
              disabled={!canBuy}
              onClick={handleAddToCart}
            >
              <ShoppingBag size={18} /> {canBuy ? 'Add to Cart' : 'Out of Stock'}
            </button>

            {/* Wishlist Button */}
            <button
              onClick={() => toggleWishlist(product.id)}
              className="btn btn-outline"
              style={{ padding: '0.75rem', borderColor: wishlist.includes(product.id) ? '#ef4444' : 'hsl(var(--border))', color: wishlist.includes(product.id) ? '#ef4444' : 'inherit' }}
              title={wishlist.includes(product.id) ? 'Remove from Wishlist' : 'Add to Wishlist'}
              aria-label={wishlist.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}
            >
              <Heart size={20} fill={wishlist.includes(product.id) ? '#ef4444' : 'none'} />
            </button>

            {canBuy && (
              <button type="button" className="btn btn-primary btn-wide" onClick={handleBuyNow}>
                <Zap size={18} aria-hidden="true" /> Buy Now
              </button>
            )}
          </div>

          <a className="btn pdp-whatsapp" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, productQuestion(product))}>
            <MessageSquare size={18} aria-hidden="true" /> Ask about this product on WhatsApp
          </a>

          {/* Social Share Bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem', borderTop: '1px solid hsl(var(--border))', paddingTop: '1rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: '700', color: 'hsl(var(--text-muted))', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <Share2 size={14} /> Share Product:
            </span>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', color: '#25D366' }}
              onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`Check out ${product.title} on ${storeSettings?.storeName || 'our store'}: ${window.location.href}`)}`, '_blank')}
            >
              WhatsApp
            </button>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', color: '#1877F2' }}
              onClick={() => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`, '_blank')}
            >
              Facebook
            </button>
            <button 
              className="btn btn-ghost" 
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem' }}
              onClick={() => {
                navigator.clipboard.writeText(window.location.href);
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 3000);
              }}
            >
              {copiedLink ? <Check size={14} style={{ color: 'hsl(var(--success))' }} /> : <Copy size={14} />} {copiedLink ? 'Copied!' : 'Copy Link'}
            </button>
          </div>

          {/* Help Block */}
          <div className="card" style={{ padding: '1rem', backgroundColor: 'hsl(var(--secondary) / 0.3)', border: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Phone size={18} style={{ color: 'hsl(var(--primary))' }} />
              <div>
                <div style={{ fontWeight: '600', fontSize: '0.85rem' }}>Need consultation or order via phone?</div>
                <div style={{ fontSize: '0.75rem', color: 'hsl(var(--text-muted))' }}>Speak to local customer assistant in Chennai.</div>
              </div>
            </div>
            <a href={phoneHref} className="btn btn-primary" style={{ padding: '0.4rem 0.8rem', fontSize: '0.75rem' }}>Call Advisor</a>
          </div>

        </div>
      </div>

      {/* Only tabs with real content are shown */}
      {tabs.length > 0 && (
        <div className="pdp-tabs">
          {tabs.map(tab => (
            <button key={tab.id} type="button" className={shownTab === tab.id ? 'active' : ''} aria-pressed={shownTab === tab.id} onClick={() => setActiveTabTab(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Tabs Content */}
      <div style={{ marginBottom: '3rem' }}>
        {shownTab === 'description' && <RichText html={product.description} />}

        {shownTab === 'specs' && (
          <div className="animate-fade-in" style={{ maxWidth: '750px' }}>
            {specLines.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                {specLines.map((line, idx) => (
                  <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '0.6rem', fontSize: '0.92rem', color: '#1e293b' }}>
                    <span style={{ color: 'hsl(var(--primary))', fontWeight: 'bold', fontSize: '1rem' }}>•</span>
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            ) : Array.isArray(product.specifications) && product.specifications.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <tbody>
                  {product.specifications.map((spec, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid hsl(var(--border))' }}>
                      <td style={{ padding: '0.75rem 0', color: 'hsl(var(--text-muted))', fontWeight: '600', width: '40%' }}>{spec.name}</td>
                      <td style={{ padding: '0.75rem 0', fontWeight: '500' }}>{spec.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>No specific feature points listed for this product.</p>
            )}
          </div>
        )}

        {shownTab === 'video' && (
          <div className="animate-fade-in" style={{ maxWidth: '750px' }}>
            <div style={{ position: 'relative', paddingBottom: '56.25%', height: 0, overflow: 'hidden', borderRadius: '12px', border: '1px solid hsl(var(--border))' }}>
              <iframe
                title="Product Video Demo"
                src={product.videoUrl}
                style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', border: 0 }}
                allowFullScreen
              />
            </div>
            <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-muted))', marginTop: '0.75rem' }}>
              * Watch complete video demonstration, assembly guidelines, and operation controls.
            </p>
          </div>
        )}

        {shownTab === 'qa' && (
          <div className="animate-fade-in">
            {product.qa && product.qa.length > 0 ? (
              product.qa.map((item, i) => (
                <div key={i} style={{ marginBottom: '1.5rem' }}>
                  <h4 style={{ fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                    <HelpCircle size={16} style={{ color: 'hsl(var(--primary))' }} /> {item.question}
                  </h4>
                  <p style={{ fontSize: '0.9rem', color: 'hsl(var(--text-muted))', paddingLeft: '1.5rem' }}>
                    {item.answer}
                  </p>
                </div>
              ))
            ) : (
              <p style={{ color: 'hsl(var(--text-muted))', fontSize: '0.9rem' }}>No questions have been asked about this product yet. Have a question? Call our team!</p>
            )}
          </div>
        )}
      </div>

      {related.length > 0 && (
        <section style={{ borderTop: '1px solid hsl(var(--border))', paddingTop: '2rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: '800', marginBottom: '1.25rem' }}>Similar products</h2>
          <div className="product-grid">
            {related.map(rel => <ProductCard key={rel.id} product={rel} onOpen={setSelectedProductId} />)}
          </div>
        </section>
      )}

      {/* Sticky Bottom Add-to-Cart Bar on Scroll */}
      {showStickyBar && (
        <div className="pdp-sticky-bar">
          <img src={imageUrl(product.image, 100)} alt="" width="40" height="40" />
          <div className="pdp-sticky-text">
            <div className="pdp-sticky-title">{product.title}</div>
            <strong>₹{product.price.toLocaleString('en-IN')}</strong>
          </div>
          <button className={`btn ${canBuy ? 'btn-outline' : 'btn-primary'}`} disabled={!canBuy} aria-label={canBuy ? 'Add to Cart' : undefined} onClick={handleAddToCart}>
            <ShoppingBag size={18} aria-hidden="true" /> <span className={canBuy ? 'pdp-sticky-add' : undefined}>{canBuy ? 'Add to Cart' : 'Out of Stock'}</span>
          </button>
          {canBuy && <button type="button" className="btn btn-primary" onClick={handleBuyNow}>Buy Now</button>}
        </div>
      )}

    </div>
  );
}
