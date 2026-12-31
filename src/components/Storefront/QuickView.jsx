import React, { useContext, useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { categoryLabel } from '../../catalog';
import { hasOptions } from '../../cart';
import { productHighlights } from '../../highlights';
import { productSlug } from '../../routing';
import { openCart } from '../../deviceLists';
import { BulkPrices, BuyButtons, BuyPrice } from './BuyBox';
import OptionPicker from './OptionPicker';
import ProductGallery from './ProductGallery';
import useBuying from './useBuying';

function QuickProduct({ product, onClose, onOpen, onCheckout }) {
  const [message, setMessage] = useState('');
  const buying = useBuying(product, {
    pickerId: 'quick-options',
    say: setMessage, // a toast would be hidden behind this window
    onAdded: () => { onClose(); openCart(); },
    onBuyNow: () => { onClose(); onCheckout(); }
  });
  const highlights = productHighlights(product).slice(0, 4);

  return (
    <div className="quick-grid">
      <ProductGallery images={product.images?.length ? product.images : [product.image]} title={product.title} />
      <div>
        <div className="pdp-kicker">{product.brand || categoryLabel(product.category)}</div>
        <h2 id="quick-title">{product.title}</h2>
        <BuyPrice buying={buying} />
        {highlights.length > 0 && (
          <dl className="pdp-highlights" aria-label="Key facts">
            {highlights.map(h => <div key={h.label}><dt>{h.label}</dt><dd>{h.value}</dd></div>)}
          </dl>
        )}
        {hasOptions(product) && <OptionPicker id="quick-options" product={product} value={buying.variant} error={buying.optionProblem} onChange={buying.choose} />}
        {buying.canBuy ? (
          <>
            <ul className="pdp-status"><li className="good"><Check size={18} aria-hidden="true" /> {product.stock > 0 ? `In stock${product.stock <= 5 ? ` (only ${product.stock} left)` : ''}` : 'Available on backorder'}</li></ul>
            <BulkPrices buying={buying} />
            <BuyButtons buying={buying} />
          </>
        ) : <ul className="pdp-status"><li className="bad">Out of stock</li></ul>}
        {message && <div className="field-error" role="alert">{message}</div>}
        <a className="link-button" href={`/products/${encodeURIComponent(productSlug(product))}`} onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          onClose();
          onOpen(product.id);
        }}>See full details</a>
      </div>
    </div>
  );
}

/** A product shown over the list it is in. Opened with quickView(id). */
export default function QuickView({ onOpen, onCheckout }) {
  const { storeProducts } = useContext(AppContext);
  const [id, setId] = useState(null);
  const dialog = useRef(null);
  const product = id && storeProducts.find(p => String(p.id) === id);

  useEffect(() => {
    const show = (e) => setId(String(e.detail));
    const hide = () => setId(null); // the back button
    window.addEventListener('quickView', show);
    window.addEventListener('popstate', hide);
    return () => { window.removeEventListener('quickView', show); window.removeEventListener('popstate', hide); };
  }, []);
  const showing = !!product;
  useEffect(() => { if (showing) dialog.current.showModal(); }, [showing]);

  if (!product) return null;
  const close = () => dialog.current?.close();
  return (
    <dialog ref={dialog} className="quick-view" aria-labelledby="quick-title" onClose={() => setId(null)} onClick={(e) => { if (e.target === dialog.current) close(); }}>
      <button type="button" className="icon-button quick-close" aria-label="Close" onClick={close}><X size={22} aria-hidden="true" /></button>
      <QuickProduct key={product.id} product={product} onClose={close} onOpen={onOpen} onCheckout={onCheckout} />
    </dialog>
  );
}
