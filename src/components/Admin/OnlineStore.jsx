import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, ChevronRight, Copy, ExternalLink, Eye, EyeOff, GripVertical, Monitor, Plus, Redo2, Smartphone, Tablet, Trash2, Undo2
} from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { unsaved } from '../../adminRoutes';
import { homeSections } from '../../homeSections';
import { maxQuantity } from '../../cart';
import { slugify } from '../../collections';
import {
  DESIGN_LIMIT, SECTIONS, SECTION_LOOK, SITE, changeSection, designSize, fontHref, freeSlug, newId, pageProblem, sectionType, sectionValues, sitePages, siteValue, themeOf
} from '../../design';
import { isTrackingId } from '../../tracking';
import Catalog from '../Storefront/Catalog';
import CustomPage from '../Storefront/CustomPage';
import Footer from '../Storefront/Footer';
import HelpButton from '../Storefront/HelpButton';
import HelpPage from '../Storefront/HelpPage';
import Home from '../Storefront/Home';
import Navbar from '../Storefront/Navbar';
import PDP from '../Storefront/PDP';
import Services from '../Storefront/Services';
import DesignField from './DesignFields';
import PreviewFrame from './PreviewFrame';
import { earlierVersions, rememberVersion, useDesign } from './useDesign';

const WIDTHS = [['computer', 'Computer', Monitor, 1366], ['tablet', 'Tablet', Tablet, 820], ['phone', 'Phone', Smartphone, 390]];
const PAGES = [['home', 'Home page'], ['catalog', 'Product list'], ['product', 'Product page'], ['services', 'Care services'], ['faq', 'Help']];
const EVERYWHERE = ['theme', 'header', 'announcement', 'menu', 'footer', 'search', 'visitors', 'extras'];
const GROUPS = ['Banners', 'Products', 'Text and photos', 'Trust and help'];
const nothing = () => {};
const move = (list, from, to) => { const next = [...list]; next.splice(to, 0, ...next.splice(from, 1)); return next; };

const DASHBOARD_CARDS = [
  ['showRevenue', 'Sales'], ['showTotalOrders', 'Orders'], ['showConversionRate', 'Average order'], ['showFulfillment', 'Orders to send'], ['showTotalProducts', 'Products'],
  ['showLowStock', 'Low in stock'], ['showSalesChart', 'Sales chart'], ['showTaskCenter', 'To do'], ['showRecentTransactions', 'Latest orders']
];

/** The website as it will look, in a frame. Clicking a part of it opens that part's form. */
function Preview({ draft, page, width, selected, goTo, onSelect }) {
  const shop = useContext(AppContext);
  const context = useMemo(() => ({ ...shop, layout: draft, layoutSettled: true }), [shop, draft]);
  const theme = themeOf(draft);
  const custom = sitePages(draft).find(p => p.id === page);
  const product = shop.storeProducts.find(p => p.image && maxQuantity(p) > 0) || shop.storeProducts[0];
  const tab = custom ? 'page' : page === 'product' ? 'catalog' : page;
  return (
    <PreviewFrame width={width} goTo={goTo}>
      <AppContext.Provider value={context}>
        {fontHref(draft.fontName) && <link rel="stylesheet" href={fontHref(draft.fontName)} />}
        {selected && <style>{`.designing [data-edit="${selected}"] { outline: 3px solid #2563eb !important; outline-offset: -3px; }`}</style>}
        <div className={`app-container designing ${theme.className}`} style={theme.style} onSubmitCapture={e => { e.preventDefault(); e.stopPropagation(); }}
          onClickCapture={(e) => {
            e.preventDefault(); // links and buttons don't work here: a click chooses what to edit
            e.stopPropagation();
            const area = e.target.closest?.('[data-edit]')?.dataset.edit;
            if (area) onSelect(area);
          }}>
          <Navbar activeTab={tab} setActiveTab={nothing} toggleCartOpen={nothing} pageSlug={custom?.slug} />
          <main style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            {page === 'home' && <Home setActiveTab={nothing} setSelectedProductId={nothing} />}
            {page === 'catalog' && <Catalog setSelectedProductId={nothing} />}
            {page === 'product' && product && <PDP productId={product.id} setSelectedProductId={nothing} setActiveTab={nothing} />}
            {page === 'services' && <Services />}
            {page === 'faq' && <HelpPage />}
            {custom && <CustomPage slug={custom.slug} onProduct={nothing} draft />}
          </main>
          {siteValue(draft, 'showHelpButton') && <div data-edit="extras"><HelpButton /></div>}
          <Footer />
        </div>
      </AppContext.Provider>
    </PreviewFrame>
  );
}

function AddSection({ onAdd, onClose }) {
  const [text, setText] = useState('');
  const shown = Object.entries(SECTIONS).filter(([, s]) => `${s.name} ${s.about}`.toLowerCase().includes(text.trim().toLowerCase()));
  return (
    <div className="design-panel">
      <PanelHead title="Add a section" onBack={onClose} />
      <input className="form-input" type="search" aria-label="Search sections" placeholder="Search sections" value={text} onChange={e => setText(e.target.value)} />
      {GROUPS.map(group => {
        const list = shown.filter(([, s]) => s.group === group);
        return list.length > 0 && (
          <div key={group}>
            <h3>{group}</h3>
            {list.map(([type, s]) => <button key={type} type="button" className="design-add" onClick={() => onAdd(type)}><strong>{s.name}</strong><span>{s.about}</span></button>)}
          </div>
        );
      })}
      {!shown.length && <p className="muted">No section found.</p>}
    </div>
  );
}

const PanelHead = ({ title, onBack }) => (
  <div className="design-panel-head"><button type="button" className="icon" aria-label="Back" onClick={onBack}><ArrowLeft size={18} /></button><h2>{title}</h2></div>
);
const Row = ({ children, off, onClick }) => <button type="button" className={`design-link${off ? ' off' : ''}`} onClick={onClick}><span>{children}</span>{off && <em>Hidden</em>}<ChevronRight size={16} aria-hidden="true" /></button>;

export default function OnlineStore({ setActiveAdminTab }) {
  const { layout, updateLayout, storeSettings, showToast, showConfirm } = useContext(AppContext);
  const design = useDesign(layout);
  const { draft, change, dirty } = design;
  const [page, setPage] = useState('home');
  const [open, setOpen] = useState(null); // what the panel on the left shows: a section id, a SITE group, 'page', 'add', 'versions', 'dashboard'
  const [goTo, setGoTo] = useState(null);
  const [device, setDevice] = useState(window.innerWidth < 900 ? 'phone' : 'computer');
  const [previewing, setPreviewing] = useState(false); // phones show the panel or the preview
  const [saving, setSaving] = useState(false);
  const dragged = useRef(null);

  useEffect(() => {
    unsaved.current = dirty;
    return () => { unsaved.current = false; };
  }, [dirty]);

  const pages = sitePages(draft);
  const custom = pages.find(p => p.id === page);
  useEffect(() => { if (!custom && !PAGES.some(([id]) => id === page)) { setPage('home'); setOpen(null); } }, [custom, page]); // its creation was undone

  const hidden = draft.hiddenSections || [];
  const ids = (custom ? custom.sections || [] : homeSections(draft)).filter(sectionType);
  const idsOf = (d) => (custom ? sitePages(d).find(p => p.id === page)?.sections || [] : homeSections(d)).filter(sectionType);
  const withIds = (d, list) => (custom ? { pages: d.pages.map(p => (p.id === page ? { ...p, sections: list } : p)) } : { sectionsOrder: list, homeSectionsAdded: true });
  const changeIds = (make) => change(d => withIds(d, make(idsOf(d))));
  const changePage = (fields, tag) => change(d => ({ pages: d.pages.map(p => (p.id === page ? { ...p, ...fields } : p)) }), tag);
  const toggle = (key) => change(d => ({ hiddenSections: (d.hiddenSections || []).includes(key) ? d.hiddenSections.filter(k => k !== key) : [...(d.hiddenSections || []), key] }));

  const show = (area, scroll = true) => {
    setOpen(area);
    if (scroll) setGoTo({ area, at: Date.now() });
  };
  const pick = (area) => { show(area, false); setPreviewing(false); };
  const openPage = (id) => { setPage(id); setOpen(id === 'home' ? null : SITE[id === 'faq' ? 'help' : id] ? (id === 'faq' ? 'help' : id) : null); };

  const taken = [...homeSections(draft), ...pages.flatMap(p => p.sections || []), ...Object.keys(draft.sectionContent || {})];
  const add = (type) => {
    // The first one on the home page keeps the plain name, so it starts with what was saved for it before
    const id = !custom && !taken.includes(type) ? type : newId(type, taken);
    changeIds(list => [...list, id]);
    show(id);
  };
  const duplicate = (id) => {
    const twin = newId(sectionType(id), taken);
    change(d => {
      const list = idsOf(d);
      return { ...withIds(d, list.toSpliced(list.indexOf(id) + 1, 0, twin)), sectionContent: { ...d.sectionContent, [twin]: sectionValues(d, id, storeSettings) } };
    });
    show(twin);
  };
  const remove = (id) => {
    changeIds(list => list.filter(x => x !== id));
    setOpen(null);
    showToast(`${SECTIONS[sectionType(id)].name} removed. Use Undo to bring it back.`, 'info');
  };
  const addPage = () => {
    const id = `page_${Date.now().toString(36)}`;
    const text = newId('rich_text', taken);
    change(d => ({
      pages: [...sitePages(d), { id, title: 'New page', slug: freeSlug('New page', sitePages(d)), description: '', sections: [text], hidden: false }]
    }));
    setPage(id);
    setOpen('page');
  };
  const removePage = () => showConfirm('Delete this page?', `“${custom.title}” will be gone from the website when you save. Menu links to it stop working.`, () => {
    change(d => ({ pages: d.pages.filter(p => p.id !== page) }));
    openPage('home');
  }, 'Delete page');

  const save = async () => {
    const problem = pages.map(p => { const why = pageProblem(p, pages); return why && `${p.title || 'New page'}: ${why}`; }).find(Boolean)
      || ((draft.navigationTabs || []).some(t => !t.label?.trim()) && 'Menu: every link needs a text.')
      || (draft.visitorsId && !isTrackingId(draft.visitorsId) && 'Visitor counts: the ID looks like G-AB12CD34EF. Copy it from your data stream in Google Analytics.');
    if (problem) return showToast(`Error: ${problem}`, 'error', 7000);
    const done = { ...design.changes };
    if (done.sectionContent) {
      // Only the sections changed here, on top of what other staff saved meanwhile, and without ones that no longer exist
      const before = design.base.current.sectionContent || {};
      const mine = Object.entries(done.sectionContent).filter(([id, v]) => JSON.stringify(v) !== JSON.stringify(before[id]));
      const used = new Set([...homeSections(draft), ...pages.flatMap(p => p.sections || [])]);
      done.sectionContent = Object.fromEntries(Object.entries({ ...layout.sectionContent, ...Object.fromEntries(mine) }).filter(([id]) => used.has(id) || !id.includes('--')));
    }
    if (designSize({ ...layout, ...done }) > DESIGN_LIMIT) return showToast('Error: the uploaded photos are too large together. Remove one, or use photos “From my products”: those take no space.', 'error', 10000);
    setSaving(true);
    const before = Object.fromEntries(Object.keys(done).map(key => [key, layout[key] ?? null]));
    const ok = await updateLayout(done);
    setSaving(false);
    if (!ok) return; // the reason has been shown; the changes stay here
    rememberVersion(before);
    design.clear();
    showToast('Saved. The website now shows your changes.');
  };

  const manage = (screen) => <button type="button" className="btn btn-outline" onClick={() => setActiveAdminTab(screen)}>{screen === 'content' ? 'Edit questions and guides in Content' : 'Edit names, pictures and order in Collections'}</button>;
  const hideSwitch = (key, label = 'Show on the website') => <div className="design-field"><label className="switch"><input type="checkbox" checked={!hidden.includes(key)} onChange={() => toggle(key)} /> {label}</label></div>;

  const panel = () => {
    if (open === 'add') return <AddSection onAdd={add} onClose={() => setOpen(null)} />;

    if (open === 'versions') {
      const versions = earlierVersions();
      return (
        <div className="design-panel">
          <PanelHead title="Earlier versions" onBack={() => setOpen(null)} />
          <p className="design-hint">The website as it was before each of your last saves on this computer. Choosing one only fills it in here: look at it, then press Save.</p>
          {versions.map((v, i) => (
            <Row key={v.at} onClick={() => { change(() => Object.assign({}, ...versions.slice(0, i + 1).map(x => x.before))); setPage('home'); showToast('Filled in. Press Save to put it on the website, or Undo.', 'info'); }}>
              Before {new Date(v.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            </Row>
          ))}
          {!versions.length && <p className="muted">Nothing here yet.</p>}
        </div>
      );
    }

    if (open === 'dashboard') {
      const cards = draft.adminDashboardWidgets || {};
      return (
        <div className="design-panel">
          <PanelHead title="Admin home page" onBack={() => setOpen(null)} />
          <p className="design-hint">What staff see on the first page of the admin. Shoppers never see this.</p>
          {DASHBOARD_CARDS.map(([key, label]) => (
            <div key={key} className="design-field"><label className="switch"><input type="checkbox" checked={cards[key] !== false} onChange={e => { const on = e.target.checked; change(d => ({ adminDashboardWidgets: { ...d.adminDashboardWidgets, [key]: on } })); }} /> {label}</label></div>
          ))}
        </div>
      );
    }

    if (open === 'page' && custom) {
      const problem = pageProblem(custom, pages);
      return (
        <div className="design-panel">
          <PanelHead title="About this page" onBack={() => setOpen(null)} />
          <DesignField field={{ key: 'title', label: 'Name', type: 'text', max: 80 }} value={custom.title} onChange={(title, tag) => {
            const follows = custom.slug === freeSlug(custom.title, pages.filter(p => p.id !== page)); // until staff change the address themselves
            changePage({ title, ...(follows && title.trim() && { slug: freeSlug(title, pages.filter(p => p.id !== page)) }) }, tag);
          }} />
          <DesignField field={{ key: 'hideTitle', label: 'Show the name at the top of the page', type: 'switch' }} value={!custom.hideTitle} onChange={(on) => changePage({ hideTitle: !on })} />
          <DesignField field={{ key: 'slug', label: 'Web address', type: 'text', max: 60, hint: `${storeSettings?.domain || ''}/pages/${custom.slug}` }} value={custom.slug} onChange={(slug, tag) => changePage({ slug: slug.toLowerCase().replace(/[\s_]+/g, '-') }, tag)} />
          {problem && <p className="field-error" role="alert">{problem} {custom.slug !== slugify(custom.slug) && slugify(custom.slug) && <button type="button" className="link-button" onClick={() => changePage({ slug: slugify(custom.slug) })}>Use “{slugify(custom.slug)}”</button>}</p>}
          <DesignField field={{ key: 'description', label: 'Text in Google', type: 'long', max: 170 }} value={custom.description || ''} onChange={(description, tag) => changePage({ description }, tag)} />
          <DesignField field={{ key: 'hidden', label: 'Shoppers can open this page', type: 'switch' }} value={!custom.hidden} onChange={(on) => changePage({ hidden: !on })} />
          {!(draft.navigationTabs || []).some(t => t.link === `/pages/${custom.slug}`) && (
            <button type="button" className="btn btn-outline" onClick={() => { change(d => ({ navigationTabs: [...(d.navigationTabs || []), { id: `nav_${Date.now()}`, label: custom.title, link: `/pages/${custom.slug}` }] })); showToast('Added to the menu.', 'info'); }}>Add it to the menu</button>
          )}
          <button type="button" className="btn btn-outline danger" onClick={removePage}><Trash2 size={15} aria-hidden="true" /> Delete this page</button>
        </div>
      );
    }

    if (Object.hasOwn(SITE, open || '')) {
      const group = SITE[open];
      return (
        <div className="design-panel" key={open}>
          <PanelHead title={group.name} onBack={() => setOpen(null)} />
          {group.hide && hideSwitch(group.hide)}
          {group.fields.map(f => <DesignField key={f.key} field={f} layout={draft} value={siteValue(draft, f.key, storeSettings)} onChange={(value, tag) => change(() => ({
            [f.key]: f.key === 'visitorsId' ? value.trim().toUpperCase() : value, ...(f.key === 'themeColors' && { themeColor: '' }) // a ready-made colour replaces the own one
          }), tag && `${f.key}/${tag}`)} />)}
          {group.manage && manage(group.manage)}
        </div>
      );
    }

    const type = sectionType(open);
    if (type && ids.includes(open)) {
      const def = SECTIONS[type];
      const values = sectionValues(draft, open, storeSettings);
      return (
        <div className="design-panel" key={open}>
          <PanelHead title={def.name} onBack={() => setOpen(null)} />
          <p className="design-hint">{def.about}</p>
          {hideSwitch(open)}
          {[...def.fields, ...SECTION_LOOK].map(f => <DesignField key={f.key} field={f} layout={draft} value={values[f.key]} onChange={(value, tag) => change(d => changeSection(d, open, f.key, value), tag && `${open}/${f.key}/${tag}`)} />)}
          {def.manage && manage(def.manage)}
          <div className="design-row">
            <button type="button" className="btn btn-outline" onClick={() => duplicate(open)}><Copy size={15} aria-hidden="true" /> Copy</button>
            <button type="button" className="btn btn-outline danger" onClick={() => remove(open)}><Trash2 size={15} aria-hidden="true" /> Remove</button>
          </div>
        </div>
      );
    }

    return (
      <div className="design-panel">
        <h3>{custom ? custom.title : PAGES.find(([id]) => id === page)?.[1]}</h3>
        {custom && <Row off={custom.hidden} onClick={() => setOpen('page')}>Name, address and Google text</Row>}
        {(custom || page === 'home') ? (
          <>
            <ol className="design-sections">
              {ids.map((id, i) => {
                const name = SECTIONS[sectionType(id)].name;
                const title = sectionValues(draft, id, storeSettings).title;
                const off = hidden.includes(id);
                return (
                  <li key={id} className={off ? 'off' : ''} draggable onDragStart={(e) => { dragged.current = id; e.dataTransfer.effectAllowed = 'move'; }}
                    onDragOver={e => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const from = dragged.current; if (from && from !== id) changeIds(list => move(list, list.indexOf(from), list.indexOf(id))); }}>
                    <GripVertical size={15} aria-hidden="true" />
                    <button type="button" className="design-section-name" onClick={() => show(id)}><strong>{name}</strong>{title && <span>{title}</span>}</button>
                    <button type="button" className="icon" aria-label={`Move ${name} up`} disabled={!i} onClick={() => { changeIds(list => move(list, i, i - 1)); setGoTo({ area: id, at: Date.now() }); }}><ArrowUp size={14} /></button>
                    <button type="button" className="icon" aria-label={`Move ${name} down`} disabled={i === ids.length - 1} onClick={() => { changeIds(list => move(list, i, i + 1)); setGoTo({ area: id, at: Date.now() }); }}><ArrowDown size={14} /></button>
                    <button type="button" className="icon" aria-pressed={!off} aria-label={off ? `Show ${name}` : `Hide ${name}`} onClick={() => toggle(id)}>{off ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                  </li>
                );
              })}
            </ol>
            <button type="button" className="btn btn-outline design-add-button" onClick={() => setOpen('add')}><Plus size={16} aria-hidden="true" /> Add a section</button>
          </>
        ) : <Row onClick={() => show(page === 'faq' ? 'help' : page)}>{SITE[page === 'faq' ? 'help' : page].name}</Row>}
        <h3>On every page</h3>
        {EVERYWHERE.map(key => <Row key={key} off={SITE[key].hide && hidden.includes(SITE[key].hide)} onClick={() => show(key)}>{SITE[key].name}</Row>)}
        <h3>More</h3>
        <Row onClick={() => setOpen('versions')}>Earlier versions</Row>
        <Row onClick={() => setOpen('dashboard')}>Admin home page</Row>
      </div>
    );
  };

  return (
    <div className={`design${previewing ? ' previewing' : ''}`}>
      <div className="design-bar">
        <h1 className="sr-only">Online Store</h1>
        <label><span className="sr-only">Page to edit</span>
          <select className="form-input" value={page} onChange={e => (e.target.value === 'new' ? addPage() : openPage(e.target.value))}>
            {PAGES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            {pages.length > 0 && <optgroup label="Your own pages">{pages.map(p => <option key={p.id} value={p.id}>{p.title || 'New page'}</option>)}</optgroup>}
            <option value="new">+ New page</option>
          </select>
        </label>
        <div className="design-devices" role="group" aria-label="Preview size">
          {WIDTHS.map(([id, name, Icon]) => <button key={id} type="button" aria-pressed={device === id} aria-label={name} title={name} onClick={() => setDevice(id)}><Icon size={17} aria-hidden="true" /></button>)}
        </div>
        <button type="button" className="icon" aria-label="Undo" title="Undo" disabled={!design.canUndo} onClick={design.undo}><Undo2 size={17} /></button>
        <button type="button" className="icon" aria-label="Redo" title="Redo" disabled={!design.canRedo} onClick={design.redo}><Redo2 size={17} /></button>
        <a className="icon design-visit" href={custom ? `/pages/${custom.slug}` : page === 'services' || page === 'faq' ? `/${page}` : page === 'home' ? '/' : '/collections/all'} target="_blank" rel="noreferrer" aria-label="Open the website" title="Open the website"><ExternalLink size={17} /></a>
        <span className="design-state" role="status">{dirty ? <span className="admin-unsaved">Not saved yet</span> : 'Everything is saved'}</span>
        <button type="button" className="btn btn-outline design-toggle" onClick={() => setPreviewing(p => !p)}>{previewing ? 'Edit' : 'Preview'}</button>
        <button type="button" className="btn btn-outline" disabled={!dirty || saving} onClick={() => showConfirm('Discard your changes?', 'Everything you changed here since the last save will be lost.', () => { design.clear(); setOpen(null); }, 'Discard')}>Discard</button>
        <button type="button" className="btn btn-primary" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving…' : 'Save'}</button>
      </div>
      <div className="design-body">
        <aside className="design-side" aria-label="What to edit">{panel()}</aside>
        <div className={`design-preview ${device}`}>
          <Preview draft={draft} page={page} width={WIDTHS.find(([id]) => id === device)[3]} selected={open} goTo={goTo} onSelect={pick} />
        </div>
      </div>
    </div>
  );
}
