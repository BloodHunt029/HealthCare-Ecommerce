import React, { useContext, useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { availableFirst, productsInCollection } from '../../catalog';
import { collectionPicture, storeCollections } from '../../collections';
import { collectionSlug } from '../../routing';
import ProductPhoto from './ProductPhoto';

// Collections grouped by what the person at home needs. Collections staff add themselves go under "More".
const NEEDS = [
  ['Moving around', ['Wheelchairs', 'Walkers & Walking Sticks']],
  ['Bed care', ['Hospital Beds & Mattresses', 'Hospital Supplies & Uniforms']],
  ['Bathroom', ['Commode & Bathroom Aids']],
  ['Breathing and check-ups', ['Respiratory Care', 'Health Monitors']],
  ['Daily care', ['Adult Diapers & Underpads', 'Protection & Hygiene', 'Women & Baby Care']],
  ['Pain and support', ['Braces & Supports', 'Physiotherapy & Pain Relief']]
];

export default function ShopMenu({ onClose, onChoose, layout }) {
  const { storeProducts: products } = useContext(AppContext);
  const panel = useRef(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    panel.current?.querySelector('a')?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === 'Escape') { close.current(); opener?.focus?.(); } };
    const onPress = (e) => { if (!panel.current?.contains(e.target) && !e.target.closest?.('[data-shop-menu]')) close.current(); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPress);
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onPress); };
  }, []);

  const groups = useMemo(() => {
    const entries = storeCollections(layout).map(c => {
      const items = availableFirst(productsInCollection(products, c.name, layout));
      return { name: c.name, department: c.department, count: items.length, picture: collectionPicture(c, items) };
    }).filter(c => c.count > 0);
    const placed = NEEDS.map(([title, departments]) => [title, departments.flatMap(d => entries.filter(e => e.department === d))]);
    const used = placed.flatMap(([, list]) => list);
    return [...placed, ['More', entries.filter(e => !used.includes(e))]].filter(([, list]) => list.length);
  }, [products, layout]);

  const link = (name) => ({
    href: `/collections/${name === 'All' ? 'all' : encodeURIComponent(collectionSlug(name, layout))}`,
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      onChoose(name);
    }
  });

  return (
    <nav className="shop-menu" id="shop-menu" aria-label="Shop by need" ref={panel}>
      <div className="shop-menu-inner">
        <div className="shop-menu-head">
          <strong>What do you need help with?</strong>
          <button type="button" className="icon-button" aria-label="Close menu" onClick={onClose}><X size={22} aria-hidden="true" /></button>
        </div>
        <div className="shop-menu-groups">
          {groups.map(([title, list]) => (
            <section key={title} aria-label={title}>
              <h2>{title}</h2>
              {list.map(c => (
                <a key={c.name} {...link(c.name)}>
                  <ProductPhoto src={c.picture} size={52} />
                  <span>{c.name}<small>{c.count} {c.count === 1 ? 'product' : 'products'}</small></span>
                </a>
              ))}
            </section>
          ))}
        </div>
        <a className="btn btn-outline" {...link('All')}>See all products</a>
      </div>
    </nav>
  );
}
