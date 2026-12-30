import { useContext, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUp, Eye, Plus } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { availableFirst, imageUrl, isPublished, productsInCollection } from '../../catalog';
import { DEPARTMENTS } from '../../departments';
import {
  collectionPicture, collectionProblem, departmentCollection, isInCollection, membershipChange, renameChange, renameInLayout, slugify, storeCollections
} from '../../collections';
import { readImage } from './readImage';
import { PageHead } from './ListTools';

const card = { backgroundColor: 'white', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' };
const small = { padding: '0.4rem 0.75rem', fontSize: '0.75rem' };
const muted = { fontSize: '0.75rem', color: 'hsl(var(--text-muted))' };
const SHOWN_AT_ONCE = 60;

const Thumb = ({ src, size = 60 }) => (
  <div style={{ width: size, height: size, borderRadius: '8px', border: '1px solid #e2e8f0', overflow: 'hidden', flexShrink: 0, backgroundColor: '#fff' }}>
    {src && <img src={imageUrl(src, size * 2)} alt="" loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}
  </div>
);

export default function CollectionsManager() {
  const { layout, updateLayout, products, updateProducts, showConfirm, showToast, storeSettings } = useContext(AppContext);
  const collections = storeCollections(layout);
  const [draft, setDraft] = useState(null); // the collection being edited, with `original` (null for a new one)
  const [picking, setPicking] = useState(null); // { ids: Set, search }
  const [listed, setListed] = useState(SHOWN_AT_ONCE);
  const [saving, setSaving] = useState(false);

  const published = useMemo(() => products.filter(isPublished), [products]);
  const overview = useMemo(() => storeCollections(layout).map(c => {
    const items = availableFirst(productsInCollection(published, c.name, layout));
    return { ...c, count: items.length, picture: collectionPicture(c, items) };
  }), [layout, published]);
  const onHome = overview.filter(c => !c.hideOnHome && c.count > 0);
  const rows = onHome.filter(c => c.count >= 4).slice(0, 3).map(c => c.name); // same rule as the website
  const removed = DEPARTMENTS.filter(d => !collections.some(c => c.department === d.name));

  /** Saves the list the website shows. `extra`: other layout fields to save with it. */
  const saveList = async (list, message, extra = {}) => {
    setSaving(true);
    const saved = await updateLayout({ collectionsList: list, collectionsComplete: true, ...extra });
    setSaving(false);
    if (saved && message) showToast(message);
    return saved;
  };

  const move = (index, by) => {
    const list = [...collections];
    list.splice(index + by, 0, list.splice(index, 1)[0]);
    saveList(list, `"${collections[index].name}" moved.`);
  };

  const setOnHome = (collection, shown) => saveList(
    collections.map(c => (c.slug === collection.slug ? { ...c, hideOnHome: !shown } : c)),
    `"${collection.name}" is ${shown ? 'now shown on' : 'hidden from'} the home page.`
  );

  const open = (collection) => {
    setListed(SHOWN_AT_ONCE);
    setDraft({ ...collection, original: collection });
  };
  const startNew = () => setDraft({ name: '', department: null, slug: '', image: '', description: '', hideOnHome: false, oldSlugs: [], original: null });
  const change = (field) => (value) => setDraft(prev => ({ ...prev, [field]: value }));

  const saveDraft = async () => {
    const { original, ...edited } = draft;
    const collection = { ...edited, name: edited.name.trim(), slug: edited.slug || slugify(edited.name) };
    const others = collections.filter(c => c.slug !== original?.slug);
    const problem = collectionProblem(collection, others);
    if (problem) return showToast(`Error: ${problem}`, 'error');

    if (!original) {
      if (await saveList([...collections, collection], `"${collection.name}" created. Now choose its products.`)) open(collection);
      return;
    }
    // Links to the old address keep working
    collection.oldSlugs = [...new Set([...original.oldSlugs, original.slug])].filter(s => s !== collection.slug && !others.some(c => c.slug === s));
    const renamed = original.name !== collection.name;
    if (renamed && !collection.department) {
      setSaving(true);
      const changes = products.flatMap(p => {
        const fields = renameChange(p, original.name, collection.name);
        return fields ? [{ id: p.id, ...fields }] : [];
      });
      const saved = await updateProducts(changes);
      setSaving(false);
      if (!saved) return;
    }
    const list = collections.map(c => (c.slug === original.slug ? collection : c));
    if (await saveList(list, `"${collection.name}" saved. The website now shows it.`, renamed ? renameInLayout(layout, original, collection.name) : {})) open(collection);
  };

  const remove = () => {
    const { original } = draft;
    const inMenu = Object.keys(renameInLayout(layout, original, '')).includes('navigationTabs');
    showConfirm('Delete collection',
      `Delete "${original.name}"? It disappears from the website. Its products stay on sale.${inMenu ? ' The top menu still links to it: change that in Online Store too.' : ''}`,
      async () => {
        if (await saveList(collections.filter(c => c.slug !== original.slug), `"${original.name}" deleted.`)) setDraft(null);
      }, 'Delete');
  };

  const saveProducts = async (wanted) => {
    const changes = products.flatMap(p => {
      const fields = membershipChange(p, draft.original, wanted(p));
      return fields ? [{ id: p.id, ...fields }] : [];
    });
    setPicking(null);
    if (!changes.length) return showToast('No products changed.', 'info');
    setSaving(true);
    const saved = await updateProducts(changes);
    setSaving(false);
    if (saved) showToast(`${changes.length} product${changes.length === 1 ? '' : 's'} updated in "${draft.original.name}".`);
  };

  if (!draft) {
    return (
      <div className="animate-fade-in">
        <PageHead title="Collections" text="Switch on the ones you want on the home page. The others stay in the Shop menu and search. The arrows change the order.">
          <button type="button" className="btn btn-primary" onClick={startNew}><Plus size={16} /> Create collection</button>
        </PageHead>
        <p className="collections-summary"><strong>{onHome.length} of {overview.length} on the home page.</strong> {rows.length > 0 && `Rows of products there: ${rows.join(', ')}.`}</p>

        <div className="grid-auto">
          {overview.map((c, i) => (
            <div key={c.slug} className="card collection-card" style={{ display: 'flex', gap: '1rem', alignItems: 'center', backgroundColor: 'white' }}>
              <Thumb src={c.picture} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h3 style={{ fontSize: '0.95rem', fontWeight: '800', marginBottom: '0.25rem' }}>{c.name}</h3>
                <div style={muted}>{c.count} product{c.count === 1 ? '' : 's'} on the website</div>
                {c.count === 0 && <div style={{ ...muted, color: '#b45309' }}>Not shown until it has products</div>}
                <label className="switch"><input type="checkbox" role="switch" aria-label={`Show ${c.name} on the home page`} checked={!c.hideOnHome} onChange={e => setOnHome(c, e.target.checked)} /> On home page</label>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div className="move">
                  <button type="button" className="btn btn-outline" style={{ padding: '0.2rem 0.4rem' }} disabled={saving || i === 0} onClick={() => move(i, -1)} aria-label={`Move ${c.name} earlier`}><ArrowUp size={14} /></button>  
                  <button type="button" className="btn btn-outline" style={{ padding: '0.2rem 0.4rem' }} disabled={saving || i === overview.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${c.name} later`}><ArrowDown size={14} /></button>  
                </div>
                <button type="button" className="btn btn-outline" style={small} onClick={() => open(collections[i])}>Edit</button>
              </div>
            </div>
          ))}
        </div>

        {removed.length > 0 && (
          <div style={{ marginTop: '2rem' }}>
            <h2 style={{ fontSize: '0.95rem', fontWeight: '800' }}>Deleted collections</h2>
            <p style={{ ...muted, margin: '0.25rem 0 0.75rem' }}>These fill themselves from product titles, so you can bring them back at any time.</p>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              {removed.map(d => (
                <button key={d.name} type="button" className="btn btn-outline" style={small} disabled={saving} onClick={() => {
                  const back = departmentCollection(d);
                  const problem = collectionProblem(back, collections);
                  if (problem) showToast(`Error: ${problem}`, 'error');
                  else saveList([...collections, back], `"${d.name}" is back on the website.`);
                }}><Plus size={14} /> {d.name}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const { original } = draft;
  const inIt = original ? products.filter(p => isInCollection(p, original)) : [];
  const members = [...inIt.filter(isPublished), ...inIt.filter(p => !isPublished(p))];
  const picture = collectionPicture(draft, availableFirst(members.filter(isPublished)));
  const slug = draft.slug || slugify(draft.name);
  const storeName = storeSettings?.storeName || 'Store';
  const edited = original ? Object.keys(draft).some(k => k !== 'original' && draft[k] !== original[k]) : true;
  const back = () => (edited && (original || draft.name)
    ? showConfirm('Leave without saving?', 'Your changes to this collection will be lost.', () => setDraft(null), 'Leave')
    : setDraft(null));
  const words = picking ? picking.search.toLowerCase().split(/\s+/).filter(Boolean) : [];
  const choices = picking ? products.filter(p => words.every(w => `${p.title} ${p.sku || ''} ${p.brand || ''}`.toLowerCase().includes(w))) : [];

  return (
    <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '1rem', gap: '0.75rem', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button type="button" onClick={back} aria-label="Back to collections" style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#64748b' }}><ArrowLeft size={18} /></button>
          <h1 style={{ fontSize: '1.25rem', fontWeight: '800', color: '#1e293b' }}>{original ? original.name : 'New collection'}</h1>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {original && (
            <>
              <a className="btn btn-outline" style={small} href={`/collections/${original.slug}`} target="_blank" rel="noreferrer"><Eye size={14} /> View on website</a>
              <button type="button" className="btn btn-outline" style={{ ...small, color: '#ef4444', borderColor: '#fecdd3' }} disabled={saving} onClick={remove}>Delete</button>
            </>
          )}
          <button type="button" className="btn btn-primary" disabled={saving || !edited} onClick={saveDraft}>{saving ? 'Saving…' : original ? 'Save' : 'Create'}</button>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        <div className="card" style={card}>
          <div className="form-group">
            <label className="form-label" htmlFor="collectionName">Name</label>
            <input id="collectionName" className="form-input" value={draft.name} maxLength={80} onChange={e => change('name')(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collectionAbout">Short description, shown at the top of its page</label>
            <textarea id="collectionAbout" className="form-input" style={{ minHeight: '60px', fontFamily: 'inherit' }} maxLength={300} value={draft.description} onChange={e => change('description')(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collectionPicture">Picture</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <Thumb src={picture} size={80} />
              <div>
                <input id="collectionPicture" type="file" accept="image/*" style={{ fontSize: '0.75rem', display: 'block' }} onChange={async (e) => {
                  const file = e.target.files[0];
                  e.target.value = '';
                  if (!file) return;
                  try { change('image')(await readImage(file, 360)); } catch (err) { showToast(`Error: ${err.message}`, 'error'); }
                }} />
                <div style={{ ...muted, marginTop: '0.4rem' }}>
                  {draft.image ? <button type="button" className="link-button" onClick={() => change('image')('')}>Use a product photo instead</button> : 'Showing a photo of one of its products.'}
                </div>
              </div>
            </div>
          </div>
          <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', fontSize: '0.85rem', fontWeight: '600' }}>
            <input type="checkbox" checked={!draft.hideOnHome} onChange={e => change('hideOnHome')(!e.target.checked)} /> Show on the home page
          </label>
        </div>

        {original && (
          <div className="card" style={card}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', gap: '1rem' }}>
              <h2 style={{ fontSize: '0.95rem', fontWeight: '800' }}>Products ({members.length})</h2>
              <button type="button" className="btn btn-outline" style={small} disabled={saving} onClick={() => setPicking({ ids: new Set(members.map(p => p.id)), search: '' })}>Choose products</button>
            </div>
            {original.department && <p style={{ ...muted, marginBottom: '0.75rem' }}>Products are added here automatically from their titles. Anything you add or remove by hand stays that way.</p>}
            {members.length === 0 && <p style={muted}>No products yet.</p>}
            {members.slice(0, listed).map(p => (
              <div key={p.id} className="collection-product" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9' }}>
                <Thumb src={p.image} size={36} />
                <span style={{ flex: 1, fontSize: '0.8rem', fontWeight: '600', minWidth: 0 }}>{p.title}</span>
                {!isPublished(p) && <span style={muted}>Not on sale</span>}
                <button type="button" className="btn btn-outline" style={{ padding: '2px 8px', fontSize: '0.7rem' }} disabled={saving} aria-label={`Remove ${p.title}`}
                  onClick={() => saveProducts(q => (q.id === p.id ? false : isInCollection(q, original)))}>Remove</button>
              </div>
            ))}
            {members.length > listed && <button type="button" className="btn btn-outline" style={{ ...small, marginTop: '0.75rem' }} onClick={() => setListed(n => n + 200)}>Show more ({members.length - listed})</button>}
          </div>
        )}

        <div className="card" style={card}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: '800', marginBottom: '1rem' }}>Search engine listing</h2>
          <div style={{ marginBottom: '1.25rem', backgroundColor: '#f8fafc', padding: '0.75rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
            <div style={{ color: '#5f6368', fontSize: '11px' }}>https://{storeSettings?.domain || window.location.host}/collections/{slug}</div>
            <div style={{ color: '#1a0dab', fontSize: '15px' }}>{draft.metaTitle || `${draft.name} | ${storeName}`}</div>
            <div style={{ color: '#4d5156', fontSize: '12px' }}>{draft.metaDescription || `Browse ${draft.name} and other home-care products at ${storeName}.`}</div>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collectionMetaTitle">Page title</label>
            <input id="collectionMetaTitle" className="form-input" maxLength={70} value={draft.metaTitle || ''} onChange={e => change('metaTitle')(e.target.value)} />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="collectionMetaDescription">Meta description</label>
            <textarea id="collectionMetaDescription" className="form-input" style={{ minHeight: '65px', fontFamily: 'inherit' }} maxLength={320} value={draft.metaDescription || ''} onChange={e => change('metaDescription')(e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" htmlFor="collectionSlug">Web address</label>
            <input id="collectionSlug" className="form-input" placeholder={slugify(draft.name)} value={draft.slug}
              onChange={e => change('slug')(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-/, ''))}
              onBlur={() => change('slug')(slugify(draft.slug))} />
            {original && <div style={{ ...muted, marginTop: '0.35rem' }}>If you change it, links to the old address keep working.</div>}
          </div>
        </div>
      </div>

      {picking && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '1rem' }} onClick={() => setPicking(null)}>
          <div role="dialog" aria-modal="true" aria-label="Choose products" style={{ width: '600px', maxWidth: '100%', maxHeight: '80vh', backgroundColor: '#fff', borderRadius: '12px', display: 'flex', flexDirection: 'column', overflow: 'hidden' }} onClick={e => e.stopPropagation()}>
            <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #e2e8f0' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: '800', marginBottom: '0.75rem' }}>Products in “{original.name}”: {picking.ids.size} chosen</h2>
              <input type="search" className="form-input" aria-label="Search products" placeholder="Search by name, SKU or brand" value={picking.search} onChange={e => setPicking(prev => ({ ...prev, search: e.target.value }))} />
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: '0.5rem 1.5rem' }}>
              {choices.slice(0, 100).map(p => (
                <label key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.5rem 0', borderBottom: '1px solid #f1f5f9', cursor: 'pointer' }}>
                  <input type="checkbox" checked={picking.ids.has(p.id)} onChange={() => setPicking(prev => {
                    const ids = new Set(prev.ids);
                    if (!ids.delete(p.id)) ids.add(p.id);
                    return { ...prev, ids };
                  })} />
                  <Thumb src={p.image} size={40} />
                  <span style={{ flex: 1, fontSize: '0.825rem', fontWeight: '600' }}>{p.title}</span>
                  {!isPublished(p) && <span style={muted}>Not on sale</span>}
                </label>
              ))}
              {choices.length > 100 && <p style={{ ...muted, padding: '0.75rem 0' }}>Showing 100 of {choices.length}. Search to narrow the list.</p>}
              {choices.length === 0 && <p style={{ ...muted, padding: '0.75rem 0' }}>No products match.</p>}
            </div>
            <div style={{ padding: '1rem 1.5rem', borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button type="button" className="btn btn-outline" onClick={() => setPicking(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" onClick={() => saveProducts(p => picking.ids.has(p.id))}>Save products</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
