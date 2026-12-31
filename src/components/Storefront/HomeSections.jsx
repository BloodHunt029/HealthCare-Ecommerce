import React, { useContext, useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { availableFirst, brandKey, discountPercent, productsInCollection } from '../../catalog';
import { collectionPicture, findCollection } from '../../collections';
import { departmentsOf } from '../../departments';
import { isRental, maxQuantity } from '../../cart';
import { pick, recentList } from '../../deviceLists';
import ProductCard from './ProductCard';
import ProductPhoto from './ProductPhoto';
import SiteLink from './SiteLink';

export const Row = ({ title, action, children }) => (
  <section className="home-row">
    {(title || action) && <div className="home-row-head"><h2>{title}</h2>{action}</div>}
    {children}
  </section>
);

export function Hero({ v, layout }) {
  const { storeProducts: products, productsLoaded } = useContext(AppContext);
  // Until staff upload their own photo, show a hospital bed
  const picture = useMemo(() => {
    const beds = findCollection('Hospital Beds & Mattresses', layout);
    return beds && collectionPicture(beds, availableFirst(productsInCollection(products, beds.name, layout)));
  }, [products, layout]);
  const photo = v.image || picture;

  return (
    <section className="hero">
      <div className={`hero-top${v.side === 'left' ? ' flip' : ''}`}>
        <div className="hero-text">
          {v.title && <h1>{v.title}</h1>}
          {v.text && <p>{v.text}</p>}
          <div className="hero-actions">
            {v.button && <SiteLink className="btn btn-primary" to={v.link}>{v.button} <ArrowRight size={18} aria-hidden="true" /></SiteLink>}
            {v.button2 && <SiteLink className="btn btn-outline" to={v.link2}>{v.button2}</SiteLink>}
          </div>
        </div>
        <div className={`hero-photo${v.image ? ' own' : ''}`}>{(photo || productsLoaded) ? <ProductPhoto src={photo} size={520} width={900} eager /> : <div className="skeleton" />}</div>
      </div>
    </section>
  );
}

/** Real reductions from MRP, the biggest first, at most two from one department. */
export function Offers({ v, onProduct }) {
  const { storeProducts: products } = useContext(AppContext);
  const offers = useMemo(() => {
    const used = {};
    return products.filter(p => p.image && discountPercent(p) > 0 && maxQuantity(p) > 0 && !isRental(p))
      .sort((a, b) => discountPercent(b) - discountPercent(a))
      .filter(p => { const d = departmentsOf(p)[0]; used[d] = (used[d] || 0) + 1; return used[d] <= 2; }) // so one kind doesn't fill the row
      .slice(0, 12);
  }, [products]);
  if (offers.length < 4) return null; // a row that can't be filled looks broken
  return <Row title={v.title}><div className="product-grid">{offers.slice(0, Number(v.count) || 4).map(p => <ProductCard key={p.id} product={p} onOpen={onProduct} />)}</div></Row>;
}

export function RecentlyViewed({ v, onProduct, except }) {
  const { storeProducts: products } = useContext(AppContext);
  const seen = pick(recentList.use(), products).filter(p => p.id !== except).slice(0, 4);
  if (!seen.length) return null;
  return <Row title={v?.title ?? 'Recently viewed'} action={<button type="button" className="link-button" onClick={() => recentList.save([])}>Clear</button>}><div className="product-grid">{seen.map(p => <ProductCard key={p.id} product={p} onOpen={onProduct} />)}</div></Row>;
}

const OWN_BRANDS = ['ayumedcare', 'aeoncare'];

const openBrand = (key) => {
  window.dispatchEvent(new CustomEvent('navigateTo', { detail: '/collections/all' }));
  setTimeout(() => window.dispatchEvent(new CustomEvent('filterBrand', { detail: key })), 50); // once the list is on the page
};

export function Brands({ v }) {
  const { storeProducts: products } = useContext(AppContext);
  const brands = useMemo(() => {
    const byKey = new Map();
    products.forEach(p => {
      const key = brandKey(p.brand);
      if (!key || OWN_BRANDS.includes(key)) return;
      const b = byKey.get(key) || { key, name: String(p.brand).trim(), count: 0 };
      b.count += 1;
      byKey.set(key, b);
    });
    return [...byKey.values()].filter(b => b.count >= 3).sort((a, b) => b.count - a.count).slice(0, 8);
  }, [products]);
  if (brands.length < 3) return null;
  return (
    <Row title={v.title}>
      <div className="brand-row">
        {brands.map(b => <button key={b.key} type="button" onClick={() => openBrand(b.key)}><strong>{b.name}</strong><small>{b.count} products</small></button>)}
      </div>
    </Row>
  );
}
