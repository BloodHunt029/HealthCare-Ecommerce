import React, { useContext } from 'react';
import { AppContext } from '../../context/AppContext';
import { findPage } from '../../design';
import Sections from './Sections';
import SiteLink from './SiteLink';

export function NotFound() {
  return (
    <div style={{ maxWidth: '640px', margin: '0 auto', padding: '4rem 1.5rem', textAlign: 'center', flex: 1 }}>
      <h1 style={{ fontSize: '2rem', fontWeight: '800', marginBottom: '0.5rem' }}>Page not found</h1>
      <p style={{ color: 'hsl(var(--text-muted))', marginBottom: '1.5rem' }}>The page you're looking for doesn't exist or has moved.</p>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <SiteLink className="btn btn-primary" to="/">Go to home page</SiteLink>
        <SiteLink className="btn btn-outline" to="/collections/all">Browse all products</SiteLink>
      </div>
    </div>
  );
}

/** A page staff made in Online Store. `draft`: also show it while it is hidden from shoppers. */
export default function CustomPage({ slug, onProduct, draft = false }) {
  const { layout, layoutSettled } = useContext(AppContext);
  const page = findPage(layout, slug);
  if (!page || (page.hidden && !draft)) return layoutSettled ? <NotFound /> : <div role="status" style={{ minHeight: '60vh' }}><span className="sr-only">Loading</span></div>;
  return (
    <div className="custom-page" style={{ flex: 1 }}>
      <h1 className={page.hideTitle ? 'sr-only' : undefined} data-edit="page">{page.title}</h1>
      <Sections ids={page.sections || []} onProduct={onProduct} />
    </div>
  );
}
