import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { availableFirst, correctedSearch, formatPrice, searchProducts } from '../../catalog';
import { storeCollections } from '../../collections';
import { priceRange } from '../../cart';
import { whatsappHref } from '../../contact';
import ProductPhoto from './ProductPhoto';

/** Search with suggestions: collections first, then products with photos and prices. Works with the arrow keys. */
export default function SearchBox({ layout, onProduct, onCollection, onSearch }) {
  const { storeProducts: products, productsLoaded, storeSettings } = useContext(AppContext);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef(null);

  useEffect(() => {
    const onPress = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onPress);
    return () => document.removeEventListener('mousedown', onPress);
  }, []);

  const typed = query.trim();
  const { shown, found, items } = useMemo(() => {
    if (!typed) return { shown: '', found: [], items: [] };
    let search = typed;
    let matches = searchProducts(products, search);
    const corrected = matches.length ? null : correctedSearch(products, search);
    if (corrected) { search = corrected; matches = searchProducts(products, search); }
    const named = searchProducts(storeCollections(layout).map(c => ({ id: c.slug, title: c.name })), search).slice(0, 3);
    return {
      shown: search,
      found: matches,
      items: [
        ...named.map(c => ({ kind: 'collection', key: `c-${c.id}`, name: c.title })),
        ...availableFirst(matches).slice(0, 6).map(p => ({ kind: 'product', key: `p-${p.id}`, product: p })),
        ...(matches.length > 6 ? [{ kind: 'all', key: 'all' }] : [])
      ]
    };
  }, [typed, products, layout]);

  const finish = (action) => { setOpen(false); setActive(-1); action(); };
  const choose = (item) => finish(() => {
    if (item.kind === 'all') return onSearch(shown);
    setQuery('');
    if (item.kind === 'collection') onCollection(item.name);
    else onProduct(item.product.id);
  });

  const onKeyDown = (e) => {
    if (e.key === 'Escape') { setOpen(false); setActive(-1); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (!items.length) return;
    e.preventDefault();
    setOpen(true);
    const next = e.key === 'ArrowDown' ? active + 1 : active - 1;
    setActive(next >= items.length ? -1 : next < -1 ? items.length - 1 : next);
  };
  useEffect(() => {
    if (active >= 0) document.getElementById(`search-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const showing = open && !!typed && productsLoaded;
  return (
    <form ref={box} className="navbar-search-form search-box" role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (showing && items[active]) choose(items[active]);
        else if (typed) finish(() => onSearch(typed));
      }}>
      <Search size={18} className="search-icon" aria-hidden="true" />
      <input
        type="text" className="form-input" role="combobox" autoComplete="off" enterKeyHint="search"
        aria-label="Search products" aria-expanded={showing} aria-controls="search-options" aria-autocomplete="list"
        aria-activedescendant={showing && active >= 0 ? `search-option-${active}` : undefined}
        placeholder="Search wheelchairs, beds, BP monitors…"
        value={query}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {query && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => { setQuery(''); box.current.querySelector('input').focus(); }}><X size={18} aria-hidden="true" /></button>}

      {showing && (
        <div className="suggestions-box">
          {items.length > 0 && shown !== typed && <p className="suggestions-note" role="status">Showing results for <strong>{shown}</strong></p>}
          {items.length === 0 && (
            <div className="suggestions-none" role="status">
              <p>Nothing found for “{typed}”.</p>
              <a className="link-button" target="_blank" rel="noopener noreferrer" href={whatsappHref(storeSettings, `Hello, do you have this: ${typed}?`)}>Ask us on WhatsApp</a>
            </div>
          )}
          <ul id="search-options" role="listbox" aria-label="Suggestions">
            {items.map((item, i) => (
              <li key={item.key} id={`search-option-${i}`} role="option" aria-selected={i === active}
                className={`suggestion-item${i === active ? ' active' : ''}`}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(item)}>
                {item.kind === 'collection' && <><span className="suggestion-kind">Collection</span><strong>{item.name}</strong></>}
                {item.kind === 'all' && <strong className="suggestion-all">See all {found.length} results</strong>}
                {item.kind === 'product' && (
                  <>
                    <ProductPhoto src={item.product.image} size={48} />
                    <span className="suggestion-name">{item.product.title}</span>
                    <strong className="suggestion-price">{priceRange(item.product).varies && 'From '}{formatPrice(priceRange(item.product).from)}</strong>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
