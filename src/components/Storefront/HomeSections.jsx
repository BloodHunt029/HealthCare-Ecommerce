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

const Row = ({ title, action, children }) => (
  <section className="home-row">
    <div className="home-row-head"><h2>{title}</h2>{action}</div>
    {children}
  </section>
);

export function Hero({ layout, narrow, onAll, onServices }) {
  const { storeProducts: products, productsLoaded } = useContext(AppContext);
  // Until staff upload their own photo, show a hospital bed
  const picture = useMemo(() => {
    const beds = findCollection('Hospital Beds & Mattresses', layout);
    return beds && collectionPicture(beds, availableFirst(productsInCollection(products, beds.name, layout)));
  }, [products, layout]);
  const photo = layout.heroImage || picture;

  return (
    <section className={`hero${narrow ? ' narrow' : ''}`}>
      <div className="hero-top">
        <div className="hero-text">
          <h1>{layout.heroTitle}</h1>
          <p>{layout.heroSubtitle}</p>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary" onClick={onAll}>{layout.heroCTA || 'Browse products'} <ArrowRight size={18} aria-hidden="true" /></button>
            <button type="button" className="btn btn-outline" onClick={onServices}>Request home setup</button>
          </div>
        </div>
        <div className={`hero-photo${layout.heroImage ? ' own' : ''}`}>{(photo || productsLoaded) ? <ProductPhoto src={photo} size={520} width={900} eager /> : <div className="skeleton" />}</div>
      </div>
    </section>
  );
}

/** Real reductions from MRP, the biggest first, at most two from one department. */
export function Offers({ onOpen }) {
  const { storeProducts: products } = useContext(AppContext);
  const offers = useMemo(() => {
    const used = {};
    return products.filter(p => p.image && discountPercent(p) > 0 && maxQuantity(p) > 0 && !isRental(p))
      .sort((a, b) => discountPercent(b) - discountPercent(a))
      .filter(p => { const d = departmentsOf(p)[0]; used[d] = (used[d] || 0) + 1; return used[d] <= 2; })
      .slice(0, 4);
  }, [products]);
  if (offers.length < 4) return null; // a row that can't be filled looks broken
  return <Row title="Offers"><div className="product-grid">{offers.map(p => <ProductCard key={p.id} product={p} onOpen={onOpen} />)}</div></Row>;
}

export function RecentlyViewed({ onOpen, except }) {
  const { storeProducts: products } = useContext(AppContext);
  const seen = pick(recentList.use(), products).filter(p => p.id !== except).slice(0, 4);
  if (!seen.length) return null;
  return <Row title="Recently viewed" action={<button type="button" className="link-button" onClick={() => recentList.save([])}>Clear</button>}><div className="product-grid">{seen.map(p => <ProductCard key={p.id} product={p} onOpen={onOpen} />)}</div></Row>;
}

const OWN_BRANDS = ['ayumedcare', 'aeoncare'];

export function Brands({ onBrand }) {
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
    <Row title="Shop by brand">
      <div className="brand-row">
        {brands.map(b => <button key={b.key} type="button" onClick={() => onBrand(b.key)}><strong>{b.name}</strong><small>{b.count} products</small></button>)}
      </div>
    </Row>
  );
}
