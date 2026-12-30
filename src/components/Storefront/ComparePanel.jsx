import React, { useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { formatPrice } from '../../catalog';
import { maxQuantity, priceRange } from '../../cart';
import { productHighlights } from '../../highlights';
import { compareList, pick, toggleCompare } from '../../deviceLists';
import ProductPhoto from './ProductPhoto';

/** The bar with the products chosen to compare, and the table comparing them. */
export default function ComparePanel({ onOpen }) {
  const { storeProducts, catalogSettled } = useContext(AppContext);
  const ids = compareList.use();
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const chosen = pick(ids, storeProducts);

  useEffect(() => { // taken off sale since it was chosen
    if (catalogSettled && chosen.length < ids.length) compareList.save(chosen.map(p => String(p.id)));
  }, [catalogSettled, chosen, ids]);
  const showing = open && chosen.length > 0;
  useEffect(() => { if (showing) dialog.current.showModal(); }, [showing]);

  if (!chosen.length) return null;
  const facts = chosen.map(p => Object.fromEntries(productHighlights(p).map(h => [h.label, h.value])));
  const rows = [...new Set(facts.flatMap(f => Object.keys(f)))];
  const view = (id) => { setOpen(false); onOpen(id); };

  return (
    <>
      <div className="compare-bar" role="region" aria-label="Products to compare">
        <ul>
          {chosen.map(p => (
            <li key={p.id}>
              <ProductPhoto src={p.image} size={44} />
              <button type="button" aria-label={`Remove ${p.title} from compare`} onClick={() => toggleCompare(p.id)}><X size={14} aria-hidden="true" /></button>
            </li>
          ))}
        </ul>
        <span className="compare-hint" role="status">{chosen.length < 2 ? 'Choose one more to compare' : `${chosen.length} of ${compareList.max} chosen`}</span>
        <button type="button" className="link-button" onClick={() => compareList.save([])}>Clear</button>
        <button type="button" className="btn btn-primary" disabled={chosen.length < 2} onClick={() => setOpen(true)}>Compare</button>
      </div>

      {showing && (
        <dialog ref={dialog} className="compare-dialog" aria-labelledby="compare-title" onClose={() => setOpen(false)}
          onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
          <div className="compare-head">
            <h2 id="compare-title">Compare products</h2>
            <button type="button" className="icon-button" aria-label="Close" onClick={() => dialog.current.close()}><X size={22} aria-hidden="true" /></button>
          </div>
          <div className="compare-scroll">
            <table>
              <thead>
                <tr>
                  <td />
                  {chosen.map(p => (
                    <th key={p.id} scope="col">
                      <ProductPhoto src={p.image} size={130} width={300} />
                      <span>{p.title}</span>
                      <button type="button" className="link-button" onClick={() => toggleCompare(p.id)} aria-label={`Remove ${p.title}`}>Remove</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr><th scope="row">Price</th>{chosen.map(p => <td key={p.id}><strong>{priceRange(p).varies && 'From '}{formatPrice(priceRange(p).from)}</strong></td>)}</tr>
                <tr><th scope="row">Brand</th>{chosen.map(p => <td key={p.id}>{p.brand || '–'}</td>)}</tr>
                {rows.map(label => (
                  <tr key={label}><th scope="row">{label}</th>{facts.map((f, i) => <td key={chosen[i].id}>{f[label] || <span className="not-stated">Not stated</span>}</td>)}</tr>
                ))}
                <tr><th scope="row">Availability</th>{chosen.map(p => <td key={p.id}>{maxQuantity(p) > 0 ? 'In stock' : 'Out of stock'}</td>)}</tr>
                <tr><td />{chosen.map(p => <td key={p.id}><button type="button" className="btn btn-primary" onClick={() => view(p.id)} aria-label={`View ${p.title}`}>View</button></td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="cart-hint">“Not stated” means the product details don’t mention it. Ask us before you buy if it matters to you.</p>
        </dialog>
      )}
    </>
  );
}
