import React from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { PAGE_SIZE } from '../../adminLists';

export const PageHead = ({ title, text, children }) => (
  <div className="admin-head">
    <div><h1>{title}</h1>{text && <p>{text}</p>}</div>
    <div className="admin-head-actions">{children}</div>
  </div>
);

export const Tabs = ({ tabs, value, onChange, label }) => (
  <div className="admin-tabs" role="group" aria-label={label}>
    {tabs.map(t => (
      <button key={t.id} type="button" aria-pressed={value === t.id} onClick={() => onChange(t.id)}>{t.label} <span>{t.count}</span></button>
    ))}
  </div>
);

export const SearchField = ({ value, onChange, placeholder }) => (
  <div className="admin-search">
    <Search size={16} aria-hidden="true" />
    <input type="text" className="form-input" placeholder={placeholder} aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  </div>
);

export function Pager({ page, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages === 1) return null;
  return (
    <nav className="admin-pager" aria-label="Pages">
      <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button>
      <span>{page * PAGE_SIZE + 1}–{Math.min(total, (page + 1) * PAGE_SIZE)} of {total}</span>
      <button type="button" aria-label="Next page" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button>
    </nav>
  );
}

/** Ticks for a list: `chosen` is a Set of ids. */
export const TickAll = ({ ids, chosen, onChange }) => {
  const all = ids.length > 0 && ids.every(id => chosen.has(id));
  return <input type="checkbox" aria-label="Select all on this page" checked={all} onChange={() => onChange(all ? new Set() : new Set(ids))} />;
};
export const Tick = ({ id, name, chosen, onChange }) => (
  <input type="checkbox" aria-label={`Select ${name}`} checked={chosen.has(id)} onClick={(e) => e.stopPropagation()} onChange={() => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    onChange(next);
  }} />
);

export const BulkBar = ({ count, onClear, children }) => (count > 0 ? (
  <div className="admin-bulk" role="region" aria-label="Actions for selected">
    <strong>{count} selected</strong>{children}<button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>Clear</button>
  </div>
) : null);
