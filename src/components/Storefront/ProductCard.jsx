import React, { useContext } from 'react';
import { ShoppingCart } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { productSlug } from '../../routing';
import { categoryLabel, discountPercent, formatPrice, imageUrl } from '../../catalog';
import { canBackorder, maxQuantity } from '../../cart';

export default function ProductCard({ product, onOpen }) {
  const { cart, addToCart, showToast } = useContext(AppContext);
  const off = discountPercent(product);
  const inCart = cart.filter(i => i.id === product.id).reduce((n, i) => n + i.qty, 0);
  const max = maxQuantity(product);
  const soldOut = max === 0;

  const open = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser open a new tab
    e.preventDefault();
    onOpen(product.id);
  };

  return (
    <article className="product-card">
      <a className="product-card-link" href={`/products/${encodeURIComponent(productSlug(product))}`} onClick={open}>
        <div className="product-card-media">
          <img src={imageUrl(product.image, 400)} alt="" loading="lazy" decoding="async" width="400" height="400" />
          {(product.offerTag || off > 0) && <span className="product-card-badge">{product.offerTag || `${off}% off`}</span>}
        </div>
        <div className="product-card-body">
          <span className="product-card-brand">{product.brand || categoryLabel(product.category)}</span>
          <h3 className="product-card-name">{product.title}</h3>
          <div className="product-card-prices">
            <strong>{formatPrice(product.price)}</strong>
            {off > 0 && <s>MRP {formatPrice(product.mrp)}</s>}
          </div>
        </div>
      </a>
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
          showToast('Added to cart', 'success');
        }}
      >
        {soldOut ? 'Out of stock' : <><ShoppingCart size={16} aria-hidden="true" /> Add to cart</>}
      </button>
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
