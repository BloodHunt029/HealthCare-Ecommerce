import React, { useContext, useId, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { formatPrice, imageUrl } from '../../catalog';
import { storeCollections } from '../../collections';
import { chosenCollection, isColor, safeLink, sitePages, tabPath } from '../../design';
import { LEGAL_PAGES, findProductBySlug, productSlug } from '../../routing';
import { readPhoto } from './readImage';

const move = (list, from, to) => { const next = [...list]; next.splice(to, 0, ...next.splice(from, 1)); return next; };
const find = (products, text) => {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  return products.filter(p => words.every(w => p.title.toLowerCase().includes(w))).slice(0, 12);
};

/** Search the shop's products and pick one, or one of its photos. */
function ProductSearch({ onPick, photos = false, label }) {
  const { storeProducts } = useContext(AppContext);
  const [text, setText] = useState('');
  const found = text.trim() ? find(storeProducts, text) : [];
  return (
    <div className="design-search">
      <input className="form-input" type="search" aria-label={label} placeholder={label} value={text} onChange={e => setText(e.target.value)} />
      {photos ? (
        <div className="design-photos">
          {found.flatMap(p => (p.images?.length ? p.images : [p.image]).filter(Boolean).slice(0, 4).map(src => (
            <button key={p.id + src} type="button" title={p.title} aria-label={`Use a photo of ${p.title}`} onClick={() => onPick(src)}><img src={imageUrl(src, 160)} alt="" loading="lazy" /></button>
          )))}
        </div>
      ) : found.length > 0 && (
        <ul>{found.map(p => <li key={p.id}><button type="button" onClick={() => { onPick(p); setText(''); }}><img src={imageUrl(p.image, 80)} alt="" /><span>{p.title}</span><small>{formatPrice(p.price)}</small></button></li>)}</ul>
      )}
      {text.trim() && !found.length && <p className="muted">No product found.</p>}
    </div>
  );
}

function ImageField({ id, value, onChange, logo }) {
  const { showToast } = useContext(AppContext);
  const [choosing, setChoosing] = useState(false);
  const [address, setAddress] = useState('');
  const upload = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { onChange(await readPhoto(file, { logo })); setChoosing(false); } catch (err) { showToast(`Error: ${err.message}`, 'error'); }
  };
  return (
    <div className="design-image">
      {value && <img className={logo ? 'logo' : ''} src={imageUrl(value, 500)} alt="Chosen photo" />}
      <div className="design-row">
        <label className="btn btn-outline"><ImagePlus size={16} aria-hidden="true" /> {value ? 'Change' : 'Upload'}<input id={id} type="file" accept="image/*" className="sr-only" onChange={upload} /></label>
        <button type="button" className="btn btn-outline" aria-expanded={choosing} onClick={() => setChoosing(c => !c)}>{logo ? 'Web address' : 'From my products'}</button>
        {value && <button type="button" className="btn btn-outline danger" onClick={() => onChange('')}>Remove</button>}
      </div>
      {choosing && (
        <div className="design-choose">
          {!logo && <ProductSearch photos label="Search a product by name" onPick={(src) => { onChange(src); setChoosing(false); }} />}
          <div className="design-row">
            <input className="form-input" aria-label="Web address of a picture" placeholder="Or paste a picture’s web address: https://…" value={address} onChange={e => setAddress(e.target.value)} />
            <button type="button" className="btn btn-outline" disabled={!/^https:\/\/\S+$/.test(address.trim())} onClick={() => { onChange(address.trim()); setAddress(''); setChoosing(false); }}>Use</button>
          </div>
        </div>
      )}
    </div>
  );
}

function LinkField({ id, value, onChange, layout }) {
  const { storeProducts, storeSettings } = useContext(AppContext);
  const groups = [
    ['Pages', [['/', 'Home page'], ['/collections/all', 'All products'], ['/services', 'Care services'], ['/faq', 'Help and questions'], ['/track', 'Track an order'], ['/account', 'My account']]],
    ['Your own pages', sitePages(layout).map(p => [`/pages/${p.slug}`, p.title])],
    ['Collections', storeCollections(layout).map(c => [`/collections/${encodeURIComponent(c.slug)}`, c.name])],
    ['Contact', [['call', 'Call the shop'], ['whatsapp', 'WhatsApp the shop']]],
    ['Policies', Object.entries(LEGAL_PAGES).map(([key, title]) => [`/pages/${key}`, title])]
  ];
  const text = String(value || '');
  // /blog and /faq are the same page; an older address of a collection still opens it
  const old = text.match(/^\/collections\/([^/]+)$/);
  const slug = old && old[1] !== 'all' && chosenCollection(layout, decodeURIComponent(old[1]))?.slug;
  const same = text === '/blog' ? '/faq' : slug ? `/collections/${encodeURIComponent(slug)}` : text;
  const listed = !same || groups.some(([, list]) => list.some(([path]) => path === same));
  const product = text.startsWith('/products/') && findProductBySlug(storeProducts, decodeURIComponent(text.slice(10)));
  const [kind, setKind] = useState(null); // 'web' or 'product', while choosing
  const shown = kind || (listed ? same : product ? 'product' : 'web');
  return (
    <>
      <select id={id} className="form-input" value={shown} onChange={(e) => {
        const choice = e.target.value;
        if (choice === 'web' || choice === 'product') return setKind(choice);
        setKind(null);
        onChange(choice);
      }}>
        <option value="">Nothing</option>
        {groups.map(([name, list]) => list.length > 0 && <optgroup key={name} label={name}>{list.map(([path, label]) => <option key={path} value={path}>{label}</option>)}</optgroup>)}
        <optgroup label="Other"><option value="product">One product…</option><option value="web">Another web address…</option></optgroup>
      </select>
      {shown === 'product' && (
        <>
          {product && <p className="muted">Opens: {product.title}</p>}
          <ProductSearch label="Search the product" onPick={(p) => { onChange(`/products/${encodeURIComponent(productSlug(p))}`); setKind(null); }} />
        </>
      )}
      {shown === 'web' && (
        <>
          <input className="form-input" aria-label="Web address" placeholder="https://…" value={listed || product ? '' : text} onChange={(e) => onChange(e.target.value)} />
          {!listed && !safeLink(text, storeSettings) && <p className="field-error">This is not a web address. It should look like https://example.com</p>}
        </>
      )}
    </>
  );
}

/** Things picked from the shop, in an order staff choose. */
function PickedList({ items, most, onChange, children }) {
  return (
    <>
      {items.length > 0 && (
        <ul className="design-picked">
          {items.map((item, i) => (
            <li key={item.id}>
              <span>{item.name}</span>
              <button type="button" className="icon" aria-label={`Move ${item.name} up`} disabled={!i} onClick={() => onChange(move(items, i, i - 1).map(x => x.id))}><ArrowUp size={14} /></button>
              <button type="button" className="icon" aria-label={`Remove ${item.name}`} onClick={() => onChange(items.filter((_, n) => n !== i).map(x => x.id))}><X size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      {items.length < most ? children : <p className="muted">That is the most this section can show.</p>}
    </>
  );
}

function ListField({ field, items, onChange, layout, label }) {
  const [open, setOpen] = useState(null);
  const most = field.most || 20;
  return (
    <div className="design-list">
      {items.map((item, i) => {
        const name = item.title || item.text?.slice(0, 40) || `${label} ${i + 1}`;
        return (
          <div key={i} className="design-item">
            <div className="design-item-head">
              <button type="button" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{open === i ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}<span>{name}</span></button>
              <button type="button" className="icon" aria-label={`Move ${name} up`} disabled={!i} onClick={() => { onChange(move(items, i, i - 1)); setOpen(null); }}><ArrowUp size={14} /></button>
              <button type="button" className="icon" aria-label={`Move ${name} down`} disabled={i === items.length - 1} onClick={() => { onChange(move(items, i, i + 1)); setOpen(null); }}><ArrowDown size={14} /></button>
              <button type="button" className="icon" aria-label={`Delete ${name}`} onClick={() => { onChange(items.filter((_, n) => n !== i)); setOpen(null); }}><Trash2 size={14} /></button>
            </div>
            {open === i && <div className="design-item-body">{field.fields.map(f => (
              <DesignField key={f.key} field={f} layout={layout} value={item[f.key] ?? f.default ?? ''} onChange={(value) => onChange(items.map((x, n) => (n === i ? { ...x, [f.key]: value } : x)), f.key + i)} />
            ))}</div>}
          </div>
        );
      })}
      {items.length < most && (
        <button type="button" className="btn btn-outline" onClick={() => { onChange([...items, Object.fromEntries(field.fields.map(f => [f.key, f.default ?? '']))]); setOpen(items.length); }}><Plus size={15} aria-hidden="true" /> Add a {field.item}</button>
      )}
    </div>
  );
}

const MENU = { item: 'link', most: 12, fields: [{ key: 'title', label: 'Text', type: 'text', max: 40 }, { key: 'link', label: 'Opens', type: 'link', default: '/collections/all' }] };
/** Menu links used to name a page or a collection. One that is edited gets a link instead; the others stay as they are. */
function MenuField({ tabs, onChange, layout }) {
  const items = tabs.map(tab => ({ id: tab.id, title: tab.label, link: tabPath(tab, layout), tab }));
  return <ListField field={MENU} items={items} label="Link" layout={layout} onChange={(next, tag) => onChange(next.map(({ tab, title, link }) => (
    tab && tab.label === title && tabPath(tab, layout) === link ? tab : { id: tab?.id || `nav_${Date.now()}`, label: title, link }
  )), tag)} />;
}

/** The control for one entry of design.js. `onChange(value, tag)`: typing with the same tag is one step to undo. */
export default function DesignField({ field, value, onChange, layout }) {
  const { storeProducts } = useContext(AppContext);
  const id = useId();
  const { type, label, hint } = field;
  const typed = (v) => onChange(v, field.key);

  if (type === 'switch') return <div className="design-field"><label className="switch"><input type="checkbox" checked={!!value} onChange={e => onChange(e.target.checked)} /> {label}</label></div>;

  const group = ['swatches', 'collections', 'products', 'list', 'menu', 'image', 'color'].includes(type);
  const Label = group ? 'div' : 'label';
  return (
    <div className="design-field" role={group ? 'group' : undefined} aria-labelledby={group ? `${id}-name` : undefined}>
      <Label className="form-label" id={`${id}-name`} htmlFor={group ? undefined : id}>{label}</Label>
      {type === 'text' && <input id={id} className="form-input" maxLength={field.max} placeholder={field.placeholder} value={value} onChange={e => typed(e.target.value)} />}
      {type === 'long' && <textarea id={id} className="form-input" rows={field.max > 1000 ? 9 : 3} maxLength={field.max} placeholder={field.placeholder} value={value} onChange={e => typed(e.target.value)} />}
      {type === 'select' && (
        <select id={id} className="form-input" value={String(value)} onChange={e => onChange(field.options.find(([v]) => String(v) === e.target.value)[0])}>
          {field.options.map(([v, name]) => <option key={v} value={String(v)}>{name}</option>)}
          {!field.options.some(([v]) => String(v) === String(value)) && <option value={String(value)} disabled>{String(value)}</option>}
        </select>
      )}
      {type === 'color' && (
        <div className="design-row">
          <input type="color" aria-label={label} value={isColor(value) ? value : '#1b7e74'} onChange={e => typed(e.target.value)} />
          <span className="muted">{isColor(value) ? value : 'Usual colour'}</span>
          {isColor(value) && <button type="button" className="link-button" onClick={() => onChange('')}>Use the usual colour</button>}
        </div>
      )}
      {type === 'swatches' && (
        <div className="design-swatches">
          {field.options.map(([v, name, hex]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}><span style={{ background: hex }} />{name}</button>)}
        </div>
      )}
      {type === 'image' && <ImageField id={id} value={value} logo={field.logo} onChange={onChange} />}
      {type === 'link' && <LinkField id={id} value={value} onChange={(v) => typed(v)} layout={layout} />}
      {type === 'collection' && (
        <select id={id} className="form-input" value={chosenCollection(layout, value)?.slug || ''} onChange={e => onChange(e.target.value)}>
          {!chosenCollection(layout, value) && <option value="">Choose a collection</option>}
          {storeCollections(layout).map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </select>
      )}
      {type === 'collections' && (
        <PickedList items={value.map(slug => ({ id: slug, name: chosenCollection(layout, slug)?.name || slug }))} most={field.most} onChange={onChange}>
          <select className="form-input" aria-label="Add a collection" value="" onChange={e => onChange([...value, e.target.value])}>
            <option value="">+ Add a collection</option>
            {storeCollections(layout).filter(c => !value.some(slug => chosenCollection(layout, slug)?.slug === c.slug)).map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
        </PickedList>
      )}
      {type === 'products' && (
        <PickedList items={value.map(pid => ({ id: pid, name: storeProducts.find(p => String(p.id) === String(pid))?.title || 'No longer on sale' }))} most={field.most} onChange={onChange}>
          <ProductSearch label="Search a product to add" onPick={(p) => { if (!value.includes(p.id)) onChange([...value, p.id]); }} />
        </PickedList>
      )}
      {type === 'list' && <ListField field={field} items={value} label={field.item[0].toUpperCase() + field.item.slice(1)} onChange={onChange} layout={layout} />}
      {type === 'menu' && <MenuField tabs={value} onChange={onChange} layout={layout} />}
      {hint && <p className="design-hint">{hint}</p>}
    </div>
  );
}
