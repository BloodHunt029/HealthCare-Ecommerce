import React, { useContext, useState, useEffect, useMemo } from 'react';
import { AppContext } from '../../context/AppContext';
import { siteValue } from '../../design';
import { reportedSearch, track } from '../../tracking';
import { SlidersHorizontal, X } from 'lucide-react';
import ProductCard, { ProductGridLoading } from './ProductCard';
import { availableFirst, brandKey, correctedSearch, discountPercent, productsInCollection, searchProducts } from '../../catalog';
import { collectionLabel, findCollection, storeCollections } from '../../collections';
import { maxQuantity, priceRange } from '../../cart';
import { facetsFor, matchesFacets } from '../../facets';

export default function Catalog({ setSelectedProductId, initialSearchVal }) {
  const { storeProducts: products, productsLoaded, layout, storeSettings } = useContext(AppContext);
  const [selectedCategory, setSelectedCategory] = useState(() => {
    return (typeof window !== 'undefined' && window.__pendingCategory) ? window.__pendingCategory : 'All';
  });
  const [priceFilter, setPriceFilter] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [sortBy, setSortBy] = useState('recommended');
  const [searchQuery, setSearchQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [facets, setFacets] = useState({}); // e.g. { weight: '120' }
  const [filtersOpen, setFiltersOpen] = useState(false); // phones only: always shown on wide screens
  const [displayPerPage, setDisplayPerPage] = useState(() => String(layout?.productsPerPage || 20));
  const [currentPage, setCurrentPage] = useState(1);

  // Sync displayPerPage if admin changes layout setting
  useEffect(() => {
    if (layout?.productsPerPage) {
      setDisplayPerPage(String(layout.productsPerPage));
    }
  }, [layout?.productsPerPage]);

  // Reset page to 1 whenever filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedCategory, selectedBrand, priceFilter, facets, searchQuery, inStockOnly, sortBy, displayPerPage]);

  // Handle incoming searches or category selections from other pages
  useEffect(() => {
    const handleSelectCategory = (e) => {
      if (typeof window !== 'undefined') {
        window.__pendingCategory = e.detail;
      }
      setSelectedCategory(e.detail);
      setSearchQuery('');
      setPriceFilter('All');
      setSelectedBrand('All');
      setFacets({});
      setSelectedProductId(null);
    };

    const handleFilterSearch = (e) => {
      setSearchQuery(e.detail);
      setSelectedCategory('All');
      setPriceFilter('All');
      setSelectedBrand('All');
      setFacets({});
      setSelectedProductId(null);
    };

    const handleFilterBrand = (e) => {
      handleFilterSearch({ detail: '' });
      setSelectedBrand(e.detail);
    };

    window.addEventListener('selectCategory', handleSelectCategory);
    window.addEventListener('filterSearch', handleFilterSearch);
    window.addEventListener('filterBrand', handleFilterBrand);

    return () => {
      window.removeEventListener('selectCategory', handleSelectCategory);
      window.removeEventListener('filterSearch', handleFilterSearch);
      window.removeEventListener('filterBrand', handleFilterBrand);
    };
  }, [setSelectedProductId]);

  // Tell the app (URL bar, navbar, SEO) which collection is showing, including changes made
  // with this page's own filters
  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.__pendingCategory = selectedCategory;
    window.dispatchEvent(new CustomEvent('catalogCategoryChanged', { detail: selectedCategory }));
  }, [selectedCategory]);

  // Sync search input if passed as prop
  useEffect(() => {
    if (initialSearchVal) {
      setSearchQuery(initialSearchVal);
    }
  }, [initialSearchVal]);

  // The collections that have products, in the admin's order
  const shownCategory = collectionLabel(selectedCategory, layout);
  const categories = useMemo(() => {
    const names = storeCollections(layout).map(c => c.name).filter(n => productsInCollection(products, n, layout).length > 0);
    if (shownCategory !== 'All' && !names.includes(shownCategory)) names.push(shownCategory);
    return ['All', ...names];
  }, [products, layout, shownCategory]);

  // Brands in the catalogue, most products first
  const brands = useMemo(() => {
    const byKey = new Map();
    products.forEach(p => {
      const k = brandKey(p.brand);
      if (!k) return;
      const b = byKey.get(k) || { key: k, name: String(p.brand).trim(), count: 0 };
      b.count += 1;
      byKey.set(k, b);
    });
    return [...byKey.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [products]);

  const description = shownCategory === 'All'
    ? siteValue(layout, 'catalogText', storeSettings)
    : findCollection(selectedCategory, layout)?.description || '';

  // Search, with a misspelt word put right when nothing matches it
  const inCollection = productsInCollection(products, selectedCategory, layout);
  const exact = searchProducts(inCollection, searchQuery);
  const corrected = productsLoaded && !exact.length ? correctedSearch(inCollection, searchQuery) : null;
  const matchingProducts = (corrected ? searchProducts(inCollection, corrected) : exact).filter(p => {
    if (!p) return false;

    if (inStockOnly && maxQuantity(p) === 0) return false;

    // Brand filter
    if (selectedBrand !== 'All' && brandKey(p.brand) !== selectedBrand) return false;
    
    // Price filter
    if (priceFilter !== 'All') {
      const priceNum = priceRange(p).from;
      if (priceFilter === 'under2k' && priceNum >= 2000) return false;
      if (priceFilter === '2k-10k' && (priceNum < 2000 || priceNum > 10000)) return false;
      if (priceFilter === 'over10k' && priceNum <= 10000) return false;
    }

    return true;
  });
  const facetChoices = facetsFor(matchingProducts, facets);
  const filteredProducts = matchingProducts.filter(p => matchesFacets(p, facets));

  // Sort logic
  // "Recommended" keeps the collection's order (or the best search matches), sold-out products last
  const sortedProducts = sortBy === 'recommended' ? availableFirst(filteredProducts) : [...filteredProducts].sort((a, b) => {
    if (sortBy === 'price-low') return priceRange(a).from - priceRange(b).from;
    if (sortBy === 'price-high') return priceRange(b).from - priceRange(a).from;
    if (sortBy === 'discount') return discountPercent(b) - discountPercent(a);
    return a.title.localeCompare(b.title);
  });

  const clearAllFilters = () => {
    if (typeof window !== 'undefined') window.__pendingCategory = 'All';
    setSelectedCategory('All');
    setPriceFilter('All');
    setSelectedBrand('All');
    setSearchQuery('');
    setInStockOnly(false);
    setFacets({});
  };

  const priceLabels = { under2k: 'Under ₹2,000', '2k-10k': '₹2,000 to ₹10,000', over10k: 'Over ₹10,000' };
  const activeFilters = [
    selectedCategory !== 'All' && { label: shownCategory, clear: () => setSelectedCategory('All') },
    selectedBrand !== 'All' && { label: brands.find(b => b.key === selectedBrand)?.name || selectedBrand, clear: () => setSelectedBrand('All') },
    priceFilter !== 'All' && { label: priceLabels[priceFilter], clear: () => setPriceFilter('All') },
    ...facetChoices.map(f => facets[f.id] && { label: `${f.label}: ${f.options.find(o => o.id === facets[f.id])?.label}`, clear: () => setFacets(c => ({ ...c, [f.id]: undefined })) }),
    inStockOnly && { label: 'In stock', clear: () => setInStockOnly(false) },
    searchQuery.trim() && { label: `"${searchQuery}"`, clear: () => setSearchQuery('') }
  ].filter(Boolean);

  // Reported once typing has stopped
  useEffect(() => {
    const term = reportedSearch(searchQuery);
    if (term.length < 3 || !productsLoaded) return;
    const timer = setTimeout(() => track('search', { search_term: term, results: sortedProducts.length }), 1500);
    return () => clearTimeout(timer);
  }, [searchQuery, productsLoaded, sortedProducts.length]);

  const perPage = Math.max(1, Number(displayPerPage) || 20);
  const totalPages = Math.ceil(sortedProducts.length / perPage) || 1;
  const startIndex = (currentPage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, sortedProducts.length);
  const paginatedProducts = sortedProducts.slice(startIndex, startIndex + perPage);

  return (
    <div className="catalog-container animate-fade-in">
      
      {/* Category Heading & Description at the Top */}
      <div className="catalog-header" data-edit="catalog">
        <h1 className="catalog-title">
          {searchQuery.trim() ? `Results for “${corrected || searchQuery.trim()}”` : shownCategory === 'All' ? siteValue(layout, 'catalogTitle', storeSettings) : shownCategory}
        </h1>
        <p className="catalog-desc">
          {corrected ? `Nothing matched “${searchQuery.trim()}”, so we searched for “${corrected}”.` : searchQuery.trim() ? '' : description}
        </p>
      </div>

      <div className="catalog-toolbar">
        <div className={`catalog-filters${filtersOpen ? ' open' : ''}`}>
          <button type="button" className="btn btn-outline catalog-filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen(o => !o)}>
            <SlidersHorizontal size={16} aria-hidden="true" /> {filtersOpen ? 'Hide filters' : `Filter${activeFilters.length ? ` (${activeFilters.length})` : ''}`}
          </button>
          <label>
            <span>Collection</span>
            <select className="form-input" value={shownCategory} onChange={(e) => { setSelectedCategory(e.target.value); setFacets({}); }}>
              {categories.map(cat => <option key={cat} value={cat}>{cat === 'All' ? 'All collections' : cat}</option>)}
            </select>
          </label>
          <label>
            <span>Price</span>
            <select className="form-input" value={priceFilter} onChange={(e) => setPriceFilter(e.target.value)}>
              <option value="All">Any price</option>
              {Object.entries(priceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>
            <span>Brand</span>
            <select className="form-input" value={selectedBrand} onChange={(e) => setSelectedBrand(e.target.value)}>
              <option value="All">All brands</option>
              {brands.map(b => <option key={b.key} value={b.key}>{b.name} ({b.count})</option>)}
            </select>
          </label>
          {facetChoices.map(f => (
            <label key={f.id}>
              <span>{f.label}</span>
              <select className="form-input" value={facets[f.id] || ''} onChange={(e) => setFacets(c => ({ ...c, [f.id]: e.target.value || undefined }))}>
                <option value="">{f.any}</option>
                {f.options.map(o => <option key={o.id} value={o.id}>{o.label} ({o.count})</option>)}
              </select>
            </label>
          ))}
          <label className="catalog-check">
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} /> In stock only
          </label>
          <label className="catalog-sort">
            <span>Sort by</span>
            <select className="form-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="recommended">{searchQuery.trim() ? 'Best match' : 'Recommended'}</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="discount">Biggest discount</option>
              <option value="name">Name: A to Z</option>
            </select>
          </label>
        </div>

        {facetChoices.some(f => facets[f.id]) && <p className="cart-hint">Only products whose details state this are shown. Ask us if you are unsure about another one.</p>}

        <div className="catalog-status">
          {productsLoaded && (
            <span role="status">
              {sortedProducts.length === 0 ? 'No products' : `${startIndex + 1}–${endIndex} of ${sortedProducts.length} products`}
            </span>
          )}
          {activeFilters.map(f => (
            <button key={f.label} type="button" className="filter-chip" onClick={f.clear} aria-label={`Remove filter ${f.label}`}>
              {f.label} <X size={14} aria-hidden="true" />
            </button>
          ))}
          {activeFilters.length > 1 && <button type="button" className="link-button" onClick={clearAllFilters}>Clear all</button>}
        </div>
      </div>

      <div>
        {!productsLoaded ? (
          <ProductGridLoading />
        ) : sortedProducts.length === 0 ? (
          <div className="card" style={{ padding: '4rem 1.5rem', textAlign: 'center' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>No products match</h2>
            <p style={{ color: 'hsl(var(--text-muted))', marginBottom: '1.5rem' }}>Try a shorter search or remove a filter.</p>
            <button className="btn btn-primary" onClick={clearAllFilters}>Show all products</button>
          </div>
        ) : (
          <div className="product-grid">
            {paginatedProducts.map(p => <ProductCard key={p.id} product={p} onOpen={setSelectedProductId} />)}
          </div>
        )}

        {/* Pagination Control Bar */}
        {sortedProducts.length > perPage && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: '600' }}>
              Page {currentPage} of {totalPages} ({sortedProducts.length} total items)
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <button
                disabled={currentPage <= 1}
                onClick={() => {
                  setCurrentPage(p => Math.max(1, p - 1));
                  window.scrollTo({ top: 200, behavior: 'smooth' });
                }}
                className="btn btn-outline"
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', opacity: currentPage <= 1 ? 0.5 : 1, cursor: currentPage <= 1 ? 'not-allowed' : 'pointer' }}
              >
                ‹ Previous
              </button>

              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 2)
                .map((page, idx, arr) => {
                  const prev = arr[idx - 1];
                  const showEllipsis = prev && page - prev > 1;
                  return (
                    <React.Fragment key={page}>
                      {showEllipsis && <span style={{ padding: '0 4px', color: '#94a3b8' }}>...</span>}
                      <button
                        onClick={() => {
                          setCurrentPage(page);
                          window.scrollTo({ top: 200, behavior: 'smooth' });
                        }}
                        style={{
                          padding: '0.4rem 0.75rem',
                          borderRadius: '6px',
                          fontSize: '0.8rem',
                          fontWeight: '700',
                          border: '1px solid',
                          borderColor: currentPage === page ? 'hsl(var(--primary))' : '#cbd5e1',
                          backgroundColor: currentPage === page ? 'hsl(var(--primary))' : '#ffffff',
                          color: currentPage === page ? '#ffffff' : '#334155',
                          cursor: 'pointer'
                        }}
                      >
                        {page}
                      </button>
                    </React.Fragment>
                  );
                })}

              <button
                disabled={currentPage >= totalPages}
                onClick={() => {
                  setCurrentPage(p => Math.min(totalPages, p + 1));
                  window.scrollTo({ top: 200, behavior: 'smooth' });
                }}
                className="btn btn-outline"
                style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem', opacity: currentPage >= totalPages ? 0.5 : 1, cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer' }}
              >
                Next ›
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
