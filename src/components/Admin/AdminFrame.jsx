import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Boxes, Eye, FolderHeart, LayoutDashboard, LayoutGrid, LogOut, Menu, Palette, PhoneCall, Search, Settings, ShieldCheck, ShoppingBag, Store, TicketPercent, Users, X } from 'lucide-react';
import { AppContext } from '../../context/AppContext';
import { canOpen } from '../../adminAccess';
import { customerMatches, matches, orderMatches, productMatches } from '../../adminLists';
import { adminPath } from '../../adminRoutes';
import ProductPhoto from '../Storefront/ProductPhoto';

const GROUPS = [
  ['', [['dashboard', 'Home', LayoutDashboard]]],
  ['Sell', [['orders', 'Orders', ShoppingBag], ['leads', 'Callbacks', PhoneCall], ['customers', 'Customers', Users]]],
  ['Catalogue', [['products', 'Products', FolderHeart], ['inventory', 'Stock', Boxes], ['collections', 'Collections', LayoutGrid], ['discounts', 'Discounts', TicketPercent]]],
  ['Website', [['content', 'Content', BookOpen], ['storefront', 'Online Store', Palette], ['settings', 'Settings', Settings]]]
];

/** One search for everything: screens, orders, products and customers. */
function FindAnything({ onOpen, onClose }) {
  const { orders, products, customers, userRole } = useContext(AppContext);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const input = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    input.current?.focus();
    return () => before?.focus?.();
  }, []);

  const results = useMemo(() => {
    const screens = GROUPS.flatMap(g => g[1]).filter(([id]) => canOpen(id, userRole));
    if (!query.trim()) return screens.map(([id, label]) => ({ key: id, kind: 'Page', title: label, go: [id] }));
    const take = (screen, list, test, show) => (canOpen(screen, userRole) ? list.filter(x => test(x, query)).slice(0, 5).map(show) : []);
    return [
      ...screens.filter(([, label]) => matches(query, [label])).map(([id, label]) => ({ key: id, kind: 'Page', title: label, go: [id] })),
      ...take('orders', orders, orderMatches, o => ({ key: `o${o.id}`, kind: 'Order', title: `${o.id} · ${o.customerName || ''}`, side: `₹${Number(o.total || 0).toLocaleString('en-IN')}`, go: ['orders', { orderId: o.id }] })),
      ...take('products', products, productMatches, p => ({ key: `p${p.id}`, kind: 'Product', title: p.title, image: p.image, side: `${Number(p.stock) || 0} in stock`, go: ['products', { productId: p.id }] })),
      ...take('customers', customers, customerMatches, c => ({ key: `c${c.id}`, kind: 'Customer', title: c.name || c.phone, side: c.phone, go: ['customers', { customerId: c.id }] }))
    ];
  }, [query, orders, products, customers, userRole]);

  const open = (r) => { onClose(); onOpen(...r.go); };
  const onKey = (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setAt(i => (results.length ? (i + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[at]) { e.preventDefault(); open(results[at]); }
    else if (e.key === 'Tab') e.preventDefault(); // nothing else to reach while this is open
  };

  return (
    <div className="admin-find-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="admin-find" role="dialog" aria-modal="true" aria-label="Find anything">
        <div className="admin-find-input">
          <Search size={18} aria-hidden="true" />
          <input ref={input} value={query} placeholder="Find an order, product, customer or page" aria-label="Find anything" role="combobox" aria-expanded="true"
            aria-controls="admin-found" aria-activedescendant={results[at] ? `found-${at}` : undefined}
            onChange={(e) => { setQuery(e.target.value); setAt(0); }} onKeyDown={onKey} />
          <button type="button" aria-label="Close search" onClick={onClose}><X size={18} /></button>
        </div>
        <ul id="admin-found" role="listbox" aria-label="Results">
          {results.map((r, i) => (
            <li key={r.key} id={`found-${i}`} role="option" aria-selected={i === at} onMouseEnter={() => setAt(i)} onClick={() => open(r)}>
              {r.kind === 'Product' && <ProductPhoto src={r.image} size={32} />}
              <span>{r.title}</span><small>{r.side}</small><em>{r.kind}</em>
            </li>
          ))}
          {!results.length && <li className="none">Nothing found for “{query}”.</li>}
        </ul>
      </div>
    </div>
  );
}

export default function AdminFrame({ screen, onOpen, onPreview, onStore, onSignOut, children }) {
  const { layout, storeSettings, orders, leads, authUser, userRole } = useContext(AppContext);
  const [menuOpen, setMenuOpen] = useState(false); // phones
  const [finding, setFinding] = useState(false);
  const content = useRef(null);
  const name = layout?.logoText || storeSettings?.storeName || 'Health Care';
  const waiting = { orders: orders.filter(o => o.status === 'pending').length, leads: leads.filter(l => (l.status || 'new') === 'new').length };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFinding(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { content.current?.scrollTo(0, 0); }, [screen]);

  const go = (...to) => { setMenuOpen(false); onOpen(...to); };
  const link = (id) => ({
    href: adminPath(id),
    onClick: (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab
      e.preventDefault();
      go(id);
    }
  });

  return (
    <div className="admin-layout">
      <aside className={`admin-sidebar${menuOpen ? ' open' : ''}`}>
        <div className="admin-brand">
          <ShieldCheck size={22} aria-hidden="true" /><strong>{name}</strong>
          <button type="button" className="admin-menu-button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}>{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
        <button type="button" className="admin-find-button" onClick={() => setFinding(true)}><Search size={16} aria-hidden="true" /> <span>Search</span><kbd>Ctrl K</kbd></button>
        <nav aria-label="Admin">
          {GROUPS.map(([title, screens]) => {
            const shown = screens.filter(([id]) => canOpen(id, userRole));
            if (!shown.length) return null;
            return (
              <div key={title} className="admin-group">
                {title && <h2>{title}</h2>}
                {shown.map(([id, label, Icon]) => (
                  <a key={id} {...link(id)} className={`admin-sidebar-link ${screen === id ? 'active' : ''}`} aria-current={screen === id ? 'page' : undefined}>
                    <Icon size={17} aria-hidden="true" /><span>{label}</span>
                    {waiting[id] > 0 && <b title={id === 'orders' ? 'Orders to send' : 'Waiting for a call'}>{waiting[id]}</b>}
                  </a>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="admin-foot">
          <button type="button" onClick={onStore}><Store size={16} aria-hidden="true" /> Go to the website</button>
          <button type="button" onClick={onPreview}><Eye size={16} aria-hidden="true" /> Preview website</button>
          <button type="button" onClick={onSignOut}><LogOut size={16} aria-hidden="true" /> Sign out</button>
          <small title={authUser?.email}>{authUser?.email}<br />{userRole}</small>
        </div>
      </aside>
      <main className="admin-content" ref={content}>{children}</main>
      {finding && <FindAnything onOpen={go} onClose={() => setFinding(false)} />}
    </div>
  );
}
