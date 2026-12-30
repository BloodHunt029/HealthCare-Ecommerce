import React, { useContext, useEffect, useMemo, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { canBackorder, hasOptions } from '../../cart';
import { inTab, PAGE_SIZE, productMatches, stockNumber, STOCK_TABS, tabCounts } from '../../adminLists';
import { unsaved } from '../../adminRoutes';
import ProductPhoto from '../Storefront/ProductPhoto';
import { PageHead, Pager, SearchField, Tabs } from './ListTools';

/** Count stock and mark sold-out sizes for many products, then save them together. */
export default function Inventory({ startWith, onOpen }) {
  const { products, updateProducts, showToast } = useContext(AppContext);
  const [tab, setTab] = useState(startWith?.tab || 'all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [edits, setEdits] = useState({}); // id -> { stock (as typed), was, soldOut: [size names], backorder }
  const [saving, setSaving] = useState(false);

  const tabs = tabCounts(STOCK_TABS, products);
  const shown = useMemo(() => products.filter(p => inTab(STOCK_TABS, tab)(p) && productMatches(p, query)), [products, tab, query]);
  const rows = shown.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const count = Object.keys(edits).length;
  useEffect(() => { if (page && page * PAGE_SIZE >= shown.length) setPage(0); }, [page, shown.length]);
  useEffect(() => {
    unsaved.current = count > 0;
    return () => { unsaved.current = false; };
  }, [count]);

  const savedOf = (p) => ({ stock: String(Number(p.stock) || 0), soldOut: hasOptions(p) ? p.options.filter(o => o.soldOut).map(o => o.name) : [], backorder: canBackorder(p) });
  const valueOf = (p) => edits[p.id] || savedOf(p);
  const edit = (p, change) => setEdits(all => {
    const next = { was: Number(p.stock) || 0, ...savedOf(p), ...all[p.id], ...change };
    const saved = savedOf(p);
    const { [p.id]: _, ...rest } = all;
    const same = String(next.stock).trim() === saved.stock && next.backorder === saved.backorder && [...next.soldOut].sort().join('|') === [...saved.soldOut].sort().join('|');
    return same ? rest : { ...rest, [p.id]: next };
  });

  const save = async () => {
    const byId = new Map(products.map(p => [String(p.id), p]));
    const list = Object.entries(edits).filter(([id]) => byId.has(id)).map(([id, e]) => ({ p: byId.get(id), e }));
    const wrong = list.find(({ e }) => stockNumber(e.stock) === null);
    if (wrong) return showToast(`Error: the stock of "${wrong.p.title}" must be a whole number, 0 or more.`, 'error', 6000);
    // An order may have taken stock since the number was typed
    const moved = list.filter(({ p, e }) => stockNumber(e.stock) !== e.was && (Number(p.stock) || 0) !== e.was);
    if (moved.length) {
      setEdits(all => Object.fromEntries(Object.entries(all).map(([id, e]) => [id, { ...e, was: Number(byId.get(id)?.stock) || 0 }])));
      return showToast(`Stock changed while you were typing (an order, or a colleague): ${moved.map(({ p }) => `${p.title}, now ${p.stock}`).join('; ')}. Check your number and save again.`, 'error', 12000);
    }
    setSaving(true);
    const saved = await updateProducts(list.map(({ p, e }) => {
      const change = { id: p.id };
      if (stockNumber(e.stock) !== (Number(p.stock) || 0)) change.stock = stockNumber(e.stock);
      if (e.backorder !== canBackorder(p)) change.inventoryPolicy = e.backorder ? 'continue' : 'deny';
      if (hasOptions(p)) change.options = p.options.map(o => ({ ...o, soldOut: e.soldOut.includes(o.name) }));
      return change;
    }));
    setSaving(false);
    if (!saved) return; // the reason has been shown; the numbers typed are kept
    setEdits({});
    showToast(`Stock saved for ${list.length} ${list.length === 1 ? 'product' : 'products'}.`);
  };

  return (
    <div>
      <PageHead title="Stock" text="Type the number you have, untick sizes that have run out, then save." />
      <div className="card admin-list">
        <Tabs tabs={tabs} value={tab} label="Stock lists" onChange={(id) => { setTab(id); setPage(0); }} />
        <div className="admin-filters"><SearchField value={query} onChange={(v) => { setQuery(v); setPage(0); }} placeholder="Search by name, brand, SKU or barcode" /></div>
        <div className="admin-table-wrap">
          <table className="admin-table stock-table">
            <thead><tr><th>Product</th><th>In stock</th><th>Sizes you have</th><th>Sell when sold out</th></tr></thead>
            <tbody>
              {rows.map(p => {
                const value = valueOf(p);
                const bad = stockNumber(value.stock) === null;
                return (
                  <tr key={p.id} className={edits[p.id] ? 'changed' : ''}>
                    <td><div className="admin-product"><ProductPhoto src={p.image} size={40} /><div><button type="button" className="admin-link" onClick={() => onOpen('products', { productId: p.id })}>{p.title}</button><small>{[p.sku, p.brand].filter(Boolean).join(' · ')}</small></div></div></td>
                    <td><input className="form-input stock-number" inputMode="numeric" aria-label={`Stock of ${p.title}`} aria-invalid={bad || undefined} value={value.stock} onFocus={(e) => e.target.select()} onChange={(e) => edit(p, { stock: e.target.value })} /></td>
                    <td>{hasOptions(p) ? <div className="stock-sizes">{p.options.map(o => {
                      const has = !value.soldOut.includes(o.name);
                      return <label key={o.name} className={has ? '' : 'out'}><input type="checkbox" checked={has} onChange={() => edit(p, { soldOut: has ? [...value.soldOut, o.name] : value.soldOut.filter(n => n !== o.name) })} /> {o.name}</label>;
                    })}</div> : <span className="muted">One size</span>}</td>
                    <td><label className="stock-backorder"><input type="checkbox" aria-label={`Sell ${p.title} when sold out`} checked={value.backorder} onChange={(e) => edit(p, { backorder: e.target.checked })} /> <span>Sell when sold out</span></label></td>
                  </tr>
                );
              })}
              {!rows.length && <tr><td colSpan="4" className="admin-none">No products here.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager page={page} total={shown.length} onPage={setPage} />
      </div>
      {count > 0 && (
        <div className="admin-savebar" role="region" aria-label="Unsaved stock">
          <span>{count} {count === 1 ? 'product' : 'products'} changed</span>
          <button type="button" className="btn btn-outline btn-sm" disabled={saving} onClick={() => setEdits({})}>Undo all</button>
          <button type="button" className="btn btn-primary btn-sm" disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save stock'}</button>
        </div>
      )}
    </div>
  );
}
