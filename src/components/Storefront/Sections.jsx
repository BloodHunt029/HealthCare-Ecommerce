import React, { useContext, useEffect, useState } from 'react';
import {
  ArrowRight, Award, ChevronLeft, ChevronRight, Clock, Heart, HelpCircle, House, IndianRupee, Mail, MapPin, MessageCircle, Phone, RotateCcw, ShieldCheck, Star, Store, Truck
} from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { availableFirst, formatPrice, imageUrl, productsInCollection } from '../../catalog';
import { DEPARTMENTS } from '../../departments';
import { collectionPicture, storeCollections } from '../../collections';
import { SECTIONS, chosenCollection, isColor, isDark, sectionType, sectionValues, siteValue } from '../../design';
import { priceRange } from '../../cart';
import { Brands, Hero, Offers, RecentlyViewed, Row } from './HomeSections';
import ProductCard, { ProductGridLoading, ProductMiniList } from './ProductCard';
import ProductPhoto from './ProductPhoto';
import SiteLink from './SiteLink';

const ICON = { truck: Truck, return: RotateCcw, shield: ShieldCheck, award: Award, phone: Phone, heart: Heart, clock: Clock, store: Store, rupee: IndianRupee, star: Star, chat: MessageCircle, home: House };
const collectionPath = (c) => `/collections/${encodeURIComponent(c.slug)}`;
const Button = ({ to, look = 'primary', children }) => (children ? <SiteLink className={`btn btn-${look}`} to={to}>{children}</SiteLink> : null);
const MoreLink = ({ to, label, children }) => (children ? <SiteLink className="link-button" to={to} aria-label={label}>{children}</SiteLink> : null);
const Heading = ({ v }) => (v.title || v.text) && (
  <div className="section-heading">
    {v.title && <h2>{v.title}</h2>}
    {v.text && <p>{v.text}</p>}
  </div>
);
const homeOnes = (layout) => storeCollections(layout).filter(c => !c.hideOnHome);

function Slides({ v }) {
  const items = v.items.filter(s => s.image || s.title);
  const [now, setNow] = useState(0);
  const [held, setHeld] = useState(false);
  const shown = Math.min(now, items.length - 1);
  const seconds = Number(v.seconds) || 0;
  useEffect(() => {
    if (!seconds || held || items.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setNow(n => (n + 1) % items.length), seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds, held, items.length]);
  if (!items.length) return null;
  const go = (by) => setNow((shown + by + items.length) % items.length);
  return (
    <section className="slides" aria-roledescription="carousel" aria-label="Highlights"
      onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      {items.map((s, i) => (
        <div key={i} className={`slide${i === shown ? ' on' : ''}`} role="group" aria-label={`${i + 1} of ${items.length}`} inert={i !== shown}>
          {s.image && <img src={imageUrl(s.image, 1400)} alt="" loading={i ? 'lazy' : 'eager'} />}
          <div>
            {s.title && <h2>{s.title}</h2>}
            {s.text && <p>{s.text}</p>}
            <Button to={s.link} look="accent">{s.button}</Button>
          </div>
        </div>
      ))}
      {items.length > 1 && (
        <div className="slides-controls">
          <button type="button" aria-label="Previous slide" onClick={() => go(-1)}><ChevronLeft size={20} aria-hidden="true" /></button>
          <span>{shown + 1} / {items.length}</span>
          <button type="button" aria-label="Next slide" onClick={() => go(1)}><ChevronRight size={20} aria-hidden="true" /></button>
        </div>
      )}
    </section>
  );
}

function Banner({ v, products, layout, onProduct }) {
  const chosen = v.products.map(id => products.find(p => String(p.id) === String(id))).filter(Boolean);
  // Without a photo of the store's own, show real products instead of a stock photo
  const shown = chosen.length ? chosen : v.image ? [] : ['Hospital Beds & Mattresses', 'Wheelchairs'].map(name => {
    const items = availableFirst(productsInCollection(products, name, layout));
    const cover = DEPARTMENTS.find(d => d.name === name).cover;
    return items.find(p => cover.test(p.title)) || items[0];
  }).filter(Boolean);
  return (
    <section className="promo">
      <div className={`promo-box${v.image ? ' photo' : ''}`} style={v.image ? { backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.85), rgba(0,0,0,.7) 40%, rgba(0,0,0,.1)), url("${imageUrl(v.image, 1400)}")` } : undefined}>
        <div className="promo-text">
          {v.title && <h2>{v.title}</h2>}
          {v.text && <p>{v.text}</p>}
          <Button to={v.link} look="accent">{v.button}</Button>
        </div>
        {shown.length > 0 && (
          <div className="banner-products">
            {shown.map(p => (
              <button key={p.id} type="button" onClick={() => onProduct(p.id)}>
                <ProductPhoto src={p.image} size={200} />
                <span>{p.title}</span>
                <strong>{priceRange(p).varies && 'From '}{formatPrice(priceRange(p).from)}</strong>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Collections({ v, products, productsLoaded, layout }) {
  const shown = homeOnes(layout).map(col => {
    const items = availableFirst(productsInCollection(products, col.name, layout));
    return { ...col, count: items.length, picture: collectionPicture(col, items) };
  }).filter(col => col.count > 0 || !productsLoaded);
  if (productsLoaded && !shown.length) return null; // all switched off in the admin
  return (
    <section className="section-wide">
      <div className="section-head"><h2>{v.title}</h2><MoreLink to="/collections/all">{v.button}</MoreLink></div>
      <div className="department-grid">
        {shown.map(col => (
          <SiteLink key={col.slug} className="department-tile" to={collectionPath(col)}>
            <span className="department-photo"><ProductPhoto src={col.picture} size={110} width={300} /></span>
            <span className="department-name">{col.name}</span>
          </SiteLink>
        ))}
      </div>
    </section>
  );
}

function Featured({ v, products, productsLoaded, layout, onProduct }) {
  const count = Number(v.count) || 4;
  const picked = v.collections.map(slug => chosenCollection(layout, slug)).filter(Boolean);
  const rows = (picked.length ? picked : homeOnes(layout))
    .map(col => ({ ...col, items: availableFirst(productsInCollection(products, col.name, layout)).slice(0, count) }))
    // A row that can't be filled looks broken, unless staff asked for it
    .filter(col => (picked.length ? col.items.length > 0 : col.items.length >= 4))
    .slice(0, picked.length || 3);
  if (productsLoaded && !rows.length) return null;
  return (
    <section className="section-wide section-rows">
      {!productsLoaded && <ProductGridLoading count={4} />}
      {rows.map(col => (
        <div key={col.slug}>
          <div className="section-head"><h2>{col.name}</h2><MoreLink to={collectionPath(col)} label={`${v.button} ${col.name}`}>{v.button}</MoreLink></div>
          <div className="product-grid">{col.items.map(p => <ProductCard key={p.id} product={p} onOpen={onProduct} />)}</div>
        </div>
      ))}
    </section>
  );
}

function ChosenProducts({ v, products, onProduct }) {
  const items = v.products.map(id => products.find(p => String(p.id) === String(id))).filter(Boolean);
  if (!items.length) return null;
  return (
    <Row title={v.title} action={<MoreLink to={v.link}>{v.button}</MoreLink>}>
      <div className="product-grid">{items.map(p => <ProductCard key={p.id} product={p} onOpen={onProduct} />)}</div>
    </Row>
  );
}

function CollectionWithPhoto({ v, products, layout, onProduct }) {
  const col = chosenCollection(layout, v.collection);
  if (!col) return null;
  const items = availableFirst(productsInCollection(products, col.name, layout));
  const photo = v.image || collectionPicture(col, items);
  return (
    <section className="section-wide photo-text">
      <div className={`photo-text-photo${v.image ? '' : ' contain'}`}><ProductPhoto src={photo} size={600} width={1000} /></div>
      <div>
        <h2>{v.title || col.name}</h2>
        {v.text && <p>{v.text}</p>}
        <ProductMiniList products={items.slice(0, 3)} onOpen={onProduct} />
        <Button to={collectionPath(col)} look="outline">{v.button}</Button>
      </div>
    </section>
  );
}

const PhotoText = ({ v }) => (v.image || v.title || v.text) && (
  <section className={`section-wide photo-text${v.side === 'right' ? ' flip' : ''}`}>
    {v.image && <div className="photo-text-photo"><img src={imageUrl(v.image, 1000)} alt="" loading="lazy" /></div>}
    <div>
      {v.title && <h2>{v.title}</h2>}
      {v.text && <p>{v.text}</p>}
      <Button to={v.link}>{v.button}</Button>
    </div>
  </section>
);

const PhotoBanner = ({ v }) => (v.image || v.title || v.text) && (
  <section className="photo-banner" style={{ backgroundImage: `linear-gradient(rgba(15,23,42,${Number(v.shade) / 100}), rgba(15,23,42,${Number(v.shade) / 100}))${v.image ? `, url("${imageUrl(v.image, 1600)}")` : ''}` }}>
    {v.title && <h2>{v.title}</h2>}
    {v.text && <p>{v.text}</p>}
    <Button to={v.link} look="accent">{v.button}</Button>
  </section>
);

const Text = ({ v }) => (v.title || v.text) && (
  <section className={`text-section ${v.align === 'left' ? 'left' : ''}`}>
    {v.title && <h2>{v.title}</h2>}
    {v.text && <p>{v.text}</p>}
    <Button to={v.link}>{v.text || v.title ? v.button : ''}</Button>
  </section>
);

const Cards = ({ v }) => {
  const items = v.items.filter(c => c.image || c.title || c.text);
  return items.length > 0 && (
    <section className="section-wide">
      <Heading v={v} />
      <div className="card-row">
        {items.map((c, i) => (
          <div key={i} className="info-card">
            {c.image && <img src={imageUrl(c.image, 700)} alt="" loading="lazy" />}
            <div>{c.title && <h3>{c.title}</h3>}{c.text && <p>{c.text}</p>}{c.button && <SiteLink className="link-button" to={c.link}>{c.button}</SiteLink>}</div>
          </div>
        ))}
      </div>
    </section>
  );
};

const youTubeId = (url) => String(url || '').match(/(?:youtu\.be\/|\/embed\/|\/shorts\/|\/live\/|[?&]v=)([\w-]{11})(?![\w-])/)?.[1];
const Video = ({ v }) => youTubeId(v.url) && (
  <section className="section-wide video-section">
    <Heading v={v} />
    <div className="video-frame">
      <iframe src={`https://www.youtube-nocookie.com/embed/${youTubeId(v.url)}`} title={v.title || 'Video'} loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowFullScreen />
    </div>
  </section>
);

const Logos = ({ v }) => {
  const items = v.items.filter(l => l.image);
  return items.length > 0 && (
    <section className="section-wide logos">
      {v.title && <h2>{v.title}</h2>}
      <div>{items.map((l, i) => { const img = <img src={imageUrl(l.image, 300)} alt={l.title || 'Brand'} loading="lazy" />; return l.link ? <SiteLink key={i} to={l.link}>{img}</SiteLink> : <span key={i}>{img}</span>; })}</div>
    </section>
  );
};

const Promises = ({ v }) => {
  const items = v.items.filter(p => p.title || p.text);
  return items.length > 0 && (
    <section className="promises">
      <div>
        {items.map((p, i) => {
          const Icon = ICON[p.icon] || ShieldCheck;
          return <div key={i}><span className="promise-icon"><Icon size={24} aria-hidden="true" /></span><div><h3>{p.title}</h3><p>{p.text}</p></div></div>;
        })}
      </div>
    </section>
  );
};

const Quotes = ({ v }) => {
  const items = v.items.filter(q => q.text);
  return items.length > 0 && (
    <section className="section-wide">
      <Heading v={v} />
      <div className="card-row">{items.map((q, i) => <figure key={i} className="info-card quote"><blockquote>{q.text}</blockquote>{q.title && <figcaption>{q.title}</figcaption>}</figure>)}</div>
    </section>
  );
};

const Questions = ({ v, faqs }) => faqs.length > 0 && (
  <section className="faq-section">
    <div>
      {v.badge && <span className="badge badge-accent">{v.badge}</span>}
      <Heading v={v} />
      {faqs.slice(0, Number(v.count) || 4).map(f => (
        <div key={f.id} className="faq-item">
          <h3><HelpCircle size={18} aria-hidden="true" /> {f.question}{f.category && <span className="badge badge-primary">{f.category}</span>}</h3>
          <p>{f.answer}</p>
        </div>
      ))}
      <Button to={v.link}>{v.button}</Button>
    </div>
  </section>
);

const Guides = ({ v, blogs }) => blogs.length > 0 && (
  <section className="section-wide">
    <Heading v={v} />
    <div className="card-row guides">
      {blogs.slice(0, Number(v.count) || 6).map(post => (
        <div key={post.id} className="card">
          <div className="guide-top"><span className="badge badge-secondary">{post.category}</span><span>{post.date}</span></div>
          <h3>{post.title}</h3>
          <p>{post.summary}</p>
          <div className="guide-end"><span>By {post.author}</span><SiteLink to="/blog" aria-label={`Read ${post.title}`}>Read Article <ArrowRight size={14} aria-hidden="true" /></SiteLink></div>
        </div>
      ))}
    </div>
  </section>
);

const CallUs = ({ v }) => (v.title || v.text) && (
  <section className="call-us">
    {v.title && <h2>{v.title}</h2>}
    {v.text && <p>{v.text}</p>}
    <div><Button to={v.link} look="accent">{v.button}</Button><Button to={v.link2} look="outline">{v.button2}</Button></div>
  </section>
);

const Contact = ({ v, layout, storeSettings }) => {
  const site = (key) => siteValue(layout, key, storeSettings);
  const phone = site('footerContactPhone'), email = site('footerContactEmail'), address = site('footerContactAddress');
  return (
    <section className="section-wide">
      <Heading v={v} />
      <ul className="contact-list">
        {address && <li><MapPin size={20} aria-hidden="true" /><div><strong>Address</strong><p>{address}</p>{v.map && <SiteLink className="link-button" to={v.map}>Open in Google Maps</SiteLink>}</div></li>}
        {phone && <li><Phone size={20} aria-hidden="true" /><div><strong>Phone</strong><p><a href={`tel:${phone.replace(/[^\d+]/g, '')}`}>{phone}</a></p><SiteLink className="link-button" to="whatsapp">WhatsApp us</SiteLink></div></li>}
        {email && <li><Mail size={20} aria-hidden="true" /><div><strong>Email</strong><p><a href={`mailto:${email}`}>{email}</a></p></div></li>}
        {v.hours && <li><Clock size={20} aria-hidden="true" /><div><strong>Opening hours</strong><p>{v.hours}</p></div></li>}
      </ul>
    </section>
  );
};

const RENDER = {
  hero: Hero, slides: Slides, banner: Banner, image_banner: PhotoBanner, collections: Collections, featured: Featured, products: ChosenProducts,
  offers: Offers, recent: RecentlyViewed, brands: Brands, collection_with_image: CollectionWithPhoto, image_text: PhotoText, rich_text: Text, cards: Cards,
  video: Video, logo_list: Logos, trust: Promises, quotes: Quotes, faq: Questions, blog: Guides, cta: CallUs, contact: Contact
};

/** The sections of the home page or of one of staff's own pages, in order. */
export default function Sections({ ids, onProduct }) {
  const { layout, storeProducts: products, productsLoaded, storeSettings, blogs, faqs } = useContext(AppContext);
  const hidden = layout?.hiddenSections || [];
  return ids.filter((id, i) => sectionType(id) && !hidden.includes(id) && ids.indexOf(id) === i).map(id => {
    const type = sectionType(id);
    const v = sectionValues(layout, id, storeSettings);
    const color = isColor(v.background) ? v.background : '';
    const Section = RENDER[type];
    return (
      <div key={id} data-edit={id} data-empty={`${SECTIONS[type].name}: nothing to show yet`}
        className={`site-section${v.space ? ` space-${v.space}` : ''}${color ? ' has-color' : ''}${isDark(color) ? ' on-dark' : ''}`} style={color ? { backgroundColor: color } : undefined}>
        <Section v={v} layout={layout} products={products} productsLoaded={productsLoaded} storeSettings={storeSettings} blogs={blogs || []} faqs={faqs || []} onProduct={onProduct} />
      </div>
    );
  });
}
