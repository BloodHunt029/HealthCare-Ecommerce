import React, { useContext, useState, useEffect } from 'react';
import { AppContext } from '../../context/AppContext';
import { HelpCircle, Phone, ArrowLeft, ShoppingBag, Zap, Heart, Copy, Check, MapPin, MessageSquare, Store, Truck } from 'lucide-react';
import ProductCard, { ProductMiniList, ProductPageLoading } from './ProductCard';
import ProductGallery from './ProductGallery';
import ProductPhoto from './ProductPhoto';
import OptionPicker from './OptionPicker';
import RichText from './RichText';
import { RecentlyViewed } from './HomeSections';
import { availableFirst, categoryLabel, discountPercent, formatPrice } from '../../catalog';
import { departmentsOf } from '../../departments';
import { findCollection } from '../../collections';
import { productHighlights } from '../../highlights';
import { backInStockRequest, phoneHref, productQuestion, rentQuestion, whatsappHref } from '../../contact';
import { canBackorder, cartItemKey, findOption, hasOptions, isRental, maxQuantity, pickupPlace, priceRange } from '../../cart';
import { deliveryEstimate } from '../../delivery';
import { goesWith } from '../../goesWith';
import { openCart, rememberSeen } from '../../deviceLists';

const PINCODE_KEY = 'ayu_pincode';
const savedPincode = () => { try { return window.localStorage.getItem(PINCODE_KEY) || ''; } catch { return ''; } };
const keepPincode = (value) => { try { window.localStorage.setItem(PINCODE_KEY, value); } catch { /* private window */ } };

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
  const [checkPincode, setCheckPincode] = useState(savedPincode);
  const [pincodeProblem, setPincodeProblem] = useState('');
  const [checkedPincode, setCheckedPincode] = useState(savedPincode);
  const [optionProblem, setOptionProblem] = useState('');

  // Sticky bar state
  const [showStickyBar, setShowStickyBar] = useState(() => window.innerWidth <= 768);

  useEffect(() => {
    const handleScroll = () => {
      // On a phone the photo fills the first screen, so the buy buttons are always at hand
      setShowStickyBar(window.innerWidth <= 768 || window.scrollY > 350);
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
      setSelectedVariant('');
      setOptionProblem('');
      rememberSeen(found.id);
      setQuantity(1);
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
      }
    };
    window.addEventListener('selectProduct', handleSelect);
    return () => window.removeEventListener('selectProduct', handleSelect);
  }, [products, setSelectedProductId]);

  if (!product && !catalogSettled) return <ProductPageLoading />;
  if (!product) {
    return (
      <div className="cart-empty" role="status">
        <p>This product is no longer available.</p>
        <button type="button" className="btn btn-primary" onClick={() => setSelectedProductId(null)}>Browse products</button>
      </div>
    );
  }

  const option = findOption(product, selectedVariant);
  const range = priceRange(product);
  const price = option ? Number(option.price) : range.from;
  const mrp = option ? Number(option.mrp) || 0 : range.varies ? 0 : Number(product.mrp) || 0;
  const rental = isRental(product);

  const inCart = cart.filter(i => i.id === product.id).reduce((n, i) => n + i.qty, 0);
  const canAdd = Math.max(0, maxQuantity(product) - inCart);

  const cartItem = {
    id: product.id,
    title: product.title,
    price,
    type: 'buy',
    qty: quantity,
    image: product.image,
    variant: option?.name || null,
    rentDuration: null,
    securityDeposit: 0
  };

  // A wrong size means a return, so nothing is chosen for the shopper
  const optionMissing = () => {
    if (!hasOptions(product) || option) return false;
    setOptionProblem(`Please choose: ${String(product.optionName || 'Size').toLowerCase().replaceAll(' / ', ' and ')}.`);
    const picker = document.getElementById('product-options');
    picker?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    picker?.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
    return true;
  };

  // Straight to checkout with the chosen quantity. Pressing it again after going back must not add more.
  const handleBuyNow = () => {
    if (optionMissing()) return;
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
    if (optionMissing()) return;
    if (quantity > canAdd) {
      showToast(canBackorder(product) ? `At most ${maxQuantity(product)} per order` : canAdd === 0 ? `All ${maxQuantity(product)} in stock are already in your cart` : `Only ${canAdd} more in stock`, 'info');
      setQuantity(Math.max(1, canAdd));
      return;
    }
    addToCart(cartItem);
    openCart();
  };

  const discountPct = discountPercent({ price, mrp });
  const department = departmentsOf(product).find(d => findCollection(d, layout));
  const category = department ? findCollection(department, layout).name : categoryLabel(product.category);
  const canBuy = maxQuantity(product) > 0 && !rental && !(hasOptions(product) && product.options.every(o => o.soldOut));
  const onBackorder = canBackorder(product) && product.stock <= 0;

  const highlights = productHighlights(product);
  const estimate = deliveryEstimate(checkedPincode || '600001', storeSettings);
  const together = canBuy ? goesWith(product, products) : [];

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
  const similar = availableFirst(products
    .filter(p => p.id !== product.id && !isRental(p) && department && departmentsOf(p).includes(department))
    .map(p => [p, inCommon(p)])
    .sort((a, b) => b[1] - a[1])
    .map(([p]) => p));
  const related = similar.slice(0, 4);
  const inStockInstead = canBuy || rental ? [] : similar.filter(p => maxQuantity(p) > 0).slice(0, 3);

  // Product Gallery Thumbnails
  const galleryImages = Array.isArray(product.images) && product.images.length > 0
    ? product.images
    : [product.image];

  return (
    <div style={{ maxWidth: '1280px', margin: '0 auto', flex: 1 }} className="pdp-container animate-fade-in">
      
      {/* Back to catalog breadcrumb */}
      <button 
        onClick={() => setSelectedProductId(null)} 
        style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: '600', color: 'hsl(var(--primary))', marginBottom: '0.5rem', fontSize: '0.875rem' }}
        className="btn btn-ghost"
      >
        <ArrowLeft size={16} /> Back to products
      </button>

      {/* Main product box */}
      <div className="pdp-grid">
        
        <ProductGallery key={product.id} images={galleryImages} title={product.title} />

        {/* Right Column: Purchasing details */}
        <div>
          <div className="pdp-kicker">{[product.brand, category].filter(Boolean).join(' • ')}</div>
          <h1 className="pdp-title">{product.title}</h1>

          <div className="pdp-price" aria-live="polite">
            <strong>{range.varies && !option && <small>From </small>}{formatPrice(price)}</strong>
            {mrp > price && !rental && <s>MRP {formatPrice(mrp)}</s>}
            {discountPct > 0 && !rental && <span className="pdp-saving">Save {formatPrice(mrp - price)} ({discountPct}%)</span>}
            {!rental && <span className="pdp-gst">GST included</span>}
          </div>

          {highlights.length > 0 && (
            <dl className="pdp-highlights" aria-label="Key facts">
              {highlights.map(h => <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>)}
            </dl>
          )}

          {hasOptions(product) && !rental && (
            <OptionPicker key={product.id} product={product} value={selectedVariant} error={optionProblem}
              onChange={(name) => { setSelectedVariant(name); if (name) setOptionProblem(''); }} />
          )}

          <ul className="pdp-status">
            {rental ? (
              <li>For rent only. Message or call us for dates, deposit and availability.</li>
            ) : onBackorder ? (
              <li className="good"><Check size={18} aria-hidden="true" /> Available on backorder. We will confirm the delivery date.</li>
            ) : canBuy ? (
              <>
                <li className="good"><Check size={18} aria-hidden="true" /> In stock{product.stock <= 5 ? ` (only ${product.stock} left)` : ''}</li>
                <li><Truck size={18} aria-hidden="true" /> <span>{estimate.text}{checkedPincode ? ` at ${checkedPincode}` : ' in Chennai'}</span></li>
              </>
            ) : (
              <li className="bad">Out of stock</li>
            )}
          </ul>

          {canBuy && (
            <div className="pdp-buy">
              <div className="qty-stepper">
                <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><span aria-hidden="true">−</span></button>
                <span aria-label="Quantity">{quantity}</span>
                <button type="button" aria-label="Increase quantity" disabled={quantity >= maxQuantity(product)} onClick={() => setQuantity(q => q + 1)}><span aria-hidden="true">+</span></button>
              </div>
              <button type="button" className="btn btn-outline pdp-add" onClick={handleAddToCart}><ShoppingBag size={18} aria-hidden="true" /> Add to Cart</button>
              <button type="button" className={`btn btn-outline pdp-heart${wishlist.includes(product.id) ? ' on' : ''}`} onClick={() => toggleWishlist(product.id)}
                aria-label={wishlist.includes(product.id) ? 'Remove from wishlist' : 'Add to wishlist'}>
                <Heart size={20} fill={wishlist.includes(product.id) ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
              <button type="button" className="btn btn-primary btn-wide" onClick={handleBuyNow}><Zap size={18} aria-hidden="true" /> Buy Now</button>
            </div>
          )}

          {rental && (
            <div className="pdp-actions">
              <a className="btn btn-primary btn-wide" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, rentQuestion(product))}><MessageSquare size={18} aria-hidden="true" /> Ask about renting on WhatsApp</a>
              <a className="btn btn-outline btn-wide" href={phoneHref(storeSettings)}><Phone size={18} aria-hidden="true" /> Call us</a>
            </div>
          )}

          {!canBuy && !rental && (
            <div className="pdp-actions">
              <a className="btn btn-primary btn-wide" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, backInStockRequest(product))}><MessageSquare size={18} aria-hidden="true" /> Tell me on WhatsApp when it is back</a>
              {inStockInstead.length > 0 && (
                <section aria-label="Similar products in stock">
                  <h2>Similar and in stock now</h2>
                  <ProductMiniList products={inStockInstead} onOpen={setSelectedProductId} />
                </section>
              )}
            </div>
          )}

          {!rental && canBuy && (
            <form className="pdp-pincode" onSubmit={(e) => {
              e.preventDefault();
              const { problem } = deliveryEstimate(checkPincode, storeSettings);
              setPincodeProblem(problem || '');
              setCheckedPincode(problem ? '' : checkPincode);
              if (!problem) keepPincode(checkPincode);
            }}>
              <label htmlFor="delivery-pincode"><MapPin size={16} aria-hidden="true" /> Delivery to your pincode</label>
              <div>
                <input id="delivery-pincode" className="form-input" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={6} value={checkPincode} placeholder="e.g. 600095"
                  aria-invalid={pincodeProblem ? true : undefined} onChange={(e) => { setCheckPincode(e.target.value.replace(/\D/g, '')); setPincodeProblem(''); }} />
                <button type="submit" className="btn btn-outline">Check</button>
              </div>
              <div role="status">
                {pincodeProblem ? <span className="field-error">{pincodeProblem}</span>
                  : checkedPincode && checkedPincode === checkPincode && <span>{onBackorder ? 'We will confirm the delivery date when you order.' : `${estimate.text} (${estimate.note}).`}</span>}
              </div>
              {pickupPlace(storeSettings) && (
                <div className="pdp-pickup"><Store size={16} aria-hidden="true" /> Or collect it free from {pickupPlace(storeSettings)}</div>
              )}
            </form>
          )}

          {!rental && (
            <a className="btn pdp-whatsapp" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, productQuestion(product, option))}>
              <MessageSquare size={18} aria-hidden="true" /> Ask about this product on WhatsApp
            </a>
          )}

          <div className="pdp-share">
            <span>Share:</span>
            <a className="link-button" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`Check out ${product.title} on ${storeSettings?.storeName || 'our store'}: ${window.location.href}`)}`}>WhatsApp</a>
            <a className="link-button" target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`}>Facebook</a>
            <button type="button" className="link-button" onClick={() => {
              navigator.clipboard.writeText(window.location.href);
              setCopiedLink(true);
              setTimeout(() => setCopiedLink(false), 3000);
            }}>
              {copiedLink ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />} {copiedLink ? 'Copied' : 'Copy link'}
            </button>
            <a className="link-button" href={phoneHref(storeSettings)}><Phone size={14} aria-hidden="true" /> Call us</a>
          </div>
        </div>
      </div>

      {together.length > 0 && (
        <section className="pdp-together">
          <h2>Goes well with this</h2>
          <ProductMiniList products={together} onOpen={setSelectedProductId} />
        </section>
      )}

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

      <RecentlyViewed onOpen={setSelectedProductId} except={product.id} />

      {/* Sticky Bottom Add-to-Cart Bar on Scroll */}
      {showStickyBar && canBuy && (
        <div className="pdp-sticky-bar">
          <ProductPhoto src={product.image} size={40} />
          <div className="pdp-sticky-text">
            <div className="pdp-sticky-title">{product.title}</div>
            <strong>{range.varies && !option && 'From '}{formatPrice(price)}</strong>
          </div>
          <button type="button" className="btn btn-outline" aria-label="Add to Cart" onClick={handleAddToCart}>
            <ShoppingBag size={18} aria-hidden="true" /> <span className="pdp-sticky-add">Add to Cart</span>
          </button>
          <button type="button" className="btn btn-primary" onClick={handleBuyNow}>Buy Now</button>
        </div>
      )}

    </div>
  );
}
