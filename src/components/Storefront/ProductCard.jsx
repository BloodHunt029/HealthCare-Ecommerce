import React, { useContext } from 'react';
import { Check, Eye, MessageSquare, Plus, ShoppingCart } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { productSlug } from '../../routing';
import { categoryLabel, discountPercent, formatPrice } from '../../catalog';
import { bulkPrices, canBackorder, hasOptions, isRental, maxQuantity, priceRange } from '../../cart';
import { siteValue } from '../../design';
import { rentQuestion, whatsappHref } from '../../contact';
import { compareList, openCart, quickView, toggleCompare } from '../../deviceLists';
import ProductPhoto from './ProductPhoto';

export default function ProductCard({ product, onOpen }) {
  const { cart, addToCart, showToast, storeSettings, layout } = useContext(AppContext);
  const comparing = compareList.use().includes(String(product.id));
  const rental = isRental(product);
  const price = priceRange(product);
  const off = rental ? 0 : discountPercent(product);
  const inCart = cart.filter(i => i.id === product.id).reduce((n, i) => n + i.qty, 0);
  const max = maxQuantity(product);
  const soldOut = max === 0;

  const open = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser open a new tab
    e.preventDefault();
    onOpen(product.id);
  };
  const openQuick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    quickView(product.id);
  };
  const bulk = rental ? null : bulkPrices(product).find(t => t.qty <= max && t.off < price.from);
  const href = `/products/${encodeURIComponent(productSlug(product))}`;

  return (
    <article className="product-card">
      <a className="product-card-link" href={href} onClick={open}>
        <div className="product-card-media">
          <ProductPhoto src={product.image} size={400} width={400} />
          {(product.offerTag || off > 0) && <span className="product-card-badge">{product.offerTag || `${off}% off`}</span>}
        </div>
        <div className="product-card-body">
          <span className="product-card-brand">{product.brand || categoryLabel(product.category)}</span>
          <h3 className="product-card-name">{product.title}</h3>
          <div className="product-card-prices">
            <strong>{price.varies && <small>From </small>}{formatPrice(price.from)}</strong>
            {off > 0 && !price.varies && <s>MRP {formatPrice(product.mrp)}</s>}
          </div>
          {bulk && <span className="product-card-bulk">{formatPrice(bulk.off)} less each for {bulk.qty} or more</span>}
        </div>
      </a>
      {!rental && siteValue(layout, 'showQuickView') && (
        <button type="button" className="quick-view-button" aria-label={`Quick view: ${product.title}`} onClick={openQuick}><Eye size={16} aria-hidden="true" /> <span>Quick view</span></button>
      )}
      {!rental && siteValue(layout, 'showCompare') && (
        <button type="button" className={`compare-toggle${comparing ? ' on' : ''}`} aria-pressed={comparing} aria-label={`Compare ${product.title}`}
          onClick={() => { if (!toggleCompare(product.id)) showToast('You can compare 3 products. Remove one first.', 'info'); }}>
          {comparing ? <Check size={14} aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />} <span>Compare</span>
        </button>
      )}
      {rental ? (
        <a className="btn btn-outline product-card-add" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, rentQuestion(product))} aria-label={`Ask about renting: ${product.title}`}>
          <MessageSquare size={16} aria-hidden="true" /> Ask to rent
        </a>
      ) : hasOptions(product) && !soldOut ? (
        <a className="btn btn-outline product-card-add" href={href} onClick={openQuick} aria-label={`Choose options for ${product.title}`}>Choose options</a>
      ) : (
        <button
          type="button"
          className="btn btn-outline product-card-add"
          disabled={soldOut}
          aria-label={soldOut ? `${product.title} is out of stock` : `Add ${product.title} to cart`}
          onClick={() => {
            if (inCart >= max) {
              showToast(canBackorder(product) ? `At most ${max} per order` : `All ${max} in stock are already in your cart`, 'info');
              return;
            }
            addToCart({ id: product.id, title: product.title, price: product.price, type: 'buy', qty: 1, image: product.image });
            openCart();
          }}
        >
          {soldOut ? 'Out of stock' : <><ShoppingCart size={16} aria-hidden="true" /> Add to cart</>}
        </button>
      )}
    </article>
  );
}

export function ProductGridLoading({ count = 8 }) {
  return (
    <div className="product-grid" role="status" aria-label="Loading products">
      {Array.from({ length: count }, (_, i) => <div key={i} className="product-card-skeleton" aria-hidden="true" />)}
    </div>
  );
}

/** The shape of a product page, shown until the product has loaded. */
export function ProductPageLoading() {
  return (
    <div className="pdp-container pdp-loading" role="status" aria-label="Loading product">
      <div className="skeleton" style={{ height: '440px' }} />
      <div>{['30%', '85%', '45%', '100%', '100%', '60%'].map((width, i) => <div key={i} className="skeleton" style={{ width, height: i === 1 ? '3.5rem' : '1.75rem' }} />)}</div>
    </div>
  );
}

/** Small rows for products beside the main one: photo, name, price. */
export function ProductMiniList({ products, onOpen }) {
  return (
    <div className="mini-list">
      {products.map(p => (
        <a key={p.id} href={`/products/${encodeURIComponent(productSlug(p))}`} onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          onOpen(p.id);
        }}>
          <ProductPhoto src={p.image} size={64} />
          <span><span className="mini-name">{p.title}</span><strong>{priceRange(p).varies && 'From '}{formatPrice(priceRange(p).from)}</strong></span>
        </a>
      ))}
    </div>
  );
}
