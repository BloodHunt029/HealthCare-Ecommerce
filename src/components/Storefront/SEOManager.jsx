import { useContext, useEffect, useState } from 'react';
import { AppContext } from '../../context/AppContext';
import { siteValue } from '../../design';
import { metaTags, pageInfo, schemaText } from '../../pageInfo';
import { siteOrigin } from '../../whatsappMessages';

/** Keeps the title and the details for search engines in step with the page. `ready`: the address has been matched to a product or collection. */
export default function SEOManager({ activeTab, selectedProductId, legalPage, pageSlug, ready }) {
  const { storeProducts: products, layout, storeSettings } = useContext(AppContext);
  const [category, setCategory] = useState('All');

  useEffect(() => {
    const follow = (e) => { if (e.detail) setCategory(e.detail); };
    window.addEventListener('selectCategory', follow);
    window.addEventListener('catalogCategoryChanged', follow);
    return () => {
      window.removeEventListener('selectCategory', follow);
      window.removeEventListener('catalogCategoryChanged', follow);
    };
  }, []);
  useEffect(() => { if (activeTab !== 'catalog') setCategory('All'); }, [activeTab]);

  const product = activeTab === 'catalog' && selectedProductId ? products.find(p => p.id === selectedProductId) : null;

  useEffect(() => {
    if (!ready) return; // the page as it was sent already has the right details
    const info = pageInfo({ tab: activeTab, product, category, legalPage, pageSlug, path: window.location.pathname }, { products, layout, settings: storeSettings, site: siteOrigin(storeSettings) });
    document.title = info.title;

    for (const [attribute, name, content] of metaTags(info)) {
      let tag = document.querySelector(`meta[${attribute}="${name}"]`);
      if (!content) { tag?.remove(); continue; }
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attribute, name);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', content);
    }

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', info.canonical);

    let schema = document.getElementById('json-ld-schema');
    if (!schema) {
      schema = document.createElement('script');
      schema.id = 'json-ld-schema';
      schema.type = 'application/ld+json';
      document.head.appendChild(schema);
    }
    schema.textContent = schemaText(info);

    const icon = siteValue(layout, 'siteIcon');
    const iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) {
      iconLink.dataset.usual ??= iconLink.getAttribute('href');
      iconLink.removeAttribute('type');
      iconLink.setAttribute('href', icon || iconLink.dataset.usual);
    }
  }, [ready, activeTab, legalPage, pageSlug, product, category, products, layout, storeSettings]);

  return null;
}
