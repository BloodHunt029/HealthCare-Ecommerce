import React from 'react';
import { ShoppingBag, Zap } from 'lucide-react';
import { discountPercent, formatPrice } from '../../catalog';

/** The price of the chosen size and quantity, with what it saves. */
export function BuyPrice({ buying, rental = false }) {
  const { price, fullPrice, mrp, range, option, bulk } = buying;
  const off = discountPercent({ price, mrp });
  return (
    <div className="pdp-price" aria-live="polite">
      <strong>{range.varies && !option && <small>From </small>}{formatPrice(price)}{bulk.length > 0 && <small> each</small>}</strong>
      {mrp > price && !rental && <s>MRP {formatPrice(mrp)}</s>}
      {off > 0 && !rental && <span className="pdp-saving">Save {formatPrice(mrp - price)} ({off}%)</span>}
      {price < fullPrice && !(off > 0) && <span className="pdp-saving">{formatPrice(fullPrice - price)} less each</span>}
      {!rental && <span className="pdp-gst">GST included</span>}
    </div>
  );
}

/** Lower prices for larger quantities. Clicking one chooses that quantity. */
export function BulkPrices({ buying }) {
  const { bulk, fullPrice, quantity, setQuantity, inCart, range, option } = buying;
  if (!bulk.length) return null;
  const reached = bulk.filter(t => t.qty <= quantity + inCart).at(-1);
  return (
    <div className="bulk-prices" role="group" aria-label="Lower price for larger quantities">
      <div className="option-label">Buy more, pay less</div>
      <div>
        {bulk.map(t => (
          <button key={t.qty} type="button" aria-pressed={reached === t} onClick={() => setQuantity(Math.max(1, t.qty - inCart))}>
            <strong>{t.qty} or more</strong>
            <span>{range.varies && !option ? `${formatPrice(t.off)} less each` : `${formatPrice(fullPrice - t.off)} each`}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Quantity, Add to Cart and Buy Now. `children`: extra buttons between them. */
export function BuyButtons({ buying, children }) {
  const { quantity, setQuantity, max, add, buyNow } = buying;
  return (
    <div className="pdp-buy">
      <div className="qty-stepper">
        <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => setQuantity(q => Math.max(1, q - 1))}><span aria-hidden="true">−</span></button>
        <span aria-label="Quantity">{quantity}</span>
        <button type="button" aria-label="Increase quantity" disabled={quantity >= max} onClick={() => setQuantity(q => q + 1)}><span aria-hidden="true">+</span></button>
      </div>
      <button type="button" className="btn btn-outline pdp-add" onClick={add}><ShoppingBag size={18} aria-hidden="true" /> Add to Cart</button>
      {children}
      <button type="button" className="btn btn-primary btn-wide" onClick={buyNow}><Zap size={18} aria-hidden="true" /> Buy Now</button>
    </div>
  );
}
