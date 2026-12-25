import React, { useContext, useState, useEffect, useMemo } from 'react';
import { AppContext } from '../../context/AppContext';
import { X } from 'lucide-react';
import ProductCard, { ProductGridLoading } from './ProductCard';
import { productsInCollection, brandKey, discountPercent } from '../../catalog';

export default function Catalog({ setSelectedProductId, initialSearchVal }) {
  const { storeProducts: products, productsLoaded, layout } = useContext(AppContext);
  const [selectedCategory, setSelectedCategory] = useState(() => {
    return (typeof window !== 'undefined' && window.__pendingCategory) ? window.__pendingCategory : 'All';
  });
  const [priceFilter, setPriceFilter] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [sortBy, setSortBy] = useState('popular');
  const [searchQuery, setSearchQuery] = useState('');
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
  }, [selectedCategory, selectedBrand, priceFilter, searchQuery, displayPerPage]);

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
      setSelectedProductId(null);
    };

    const handleFilterSearch = (e) => {
      setSearchQuery(e.detail);
      setSelectedCategory('All');
      setPriceFilter('All');
      setSelectedBrand('All');
      setSelectedProductId(null);
    };

    window.addEventListener('selectCategory', handleSelectCategory);
    window.addEventListener('filterSearch', handleFilterSearch);

    return () => {
      window.removeEventListener('selectCategory', handleSelectCategory);
      window.removeEventListener('filterSearch', handleFilterSearch);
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

  // Collections staff set up first, then the standard ones that have products
  const categories = useMemo(() => {
    const key = (n) => String(n).toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '');
    const seen = new Set();
    const names = [
      ...(layout?.collectionsList || []).map(c => c?.name),
      'Hospital Bed', 'Wheelchairs', 'Walkers & Walkstick', 'Home Care', 'Mobility Aid', 'Respiratory Care',
      'Diagnostics', 'Rehab & Ortho', 'Surgicals & PPE', 'Hospital Supplies', 'Mother & Baby Care'
    ].filter(n => n && !seen.has(key(n)) && seen.add(key(n)) && productsInCollection(products, n).length > 0);
    if (selectedCategory !== 'All' && !names.includes(selectedCategory)) names.push(selectedCategory);
    return ['All', ...names];
  }, [products, layout?.collectionsList, selectedCategory]);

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

  // Category Description Maps matching AyuMedCare DTC theme
  const categoryDescriptions = {
    'All': 'Discover our comprehensive catalog of premium medical and home-care products. Explore mobility solutions, diagnostics monitors, hospital cots and daily patient hygiene support.',
    'Hospital Bed': 'Discover manual and 5-function electric hospital beds, medical mattresses, guard rails, and ICU cot accessories for home recovery.',
    'Hospital Bed Collection': 'Discover manual and 5-function electric hospital beds, medical mattresses, guard rails, and ICU cot accessories for home recovery.',
    'Wheelchairs': 'Find lightweight folding wheelchairs, electric motorized wheelchairs, commode chairs, and mobility transit equipment.',
    'Wheelchair': 'Find lightweight folding wheelchairs, electric motorized wheelchairs, commode chairs, and mobility transit equipment.',
    'Walkers & Walkstick': 'Browse height-adjustable aluminum patient walkers, quad cane walking sticks, elbow crutches, and mobility balance aids.',
    'Walkers & Walkstick Collection': 'Browse height-adjustable aluminum patient walkers, quad cane walking sticks, elbow crutches, and mobility balance aids.',
    'Home Care': 'Discover hospital beds, bed accessories, incontinence diapers, and bathroom assist safety handles for patient comfort.',
    'Mobility Aid': 'Find lightweight folding wheelchairs, commode chairs, walkers, and transfer aids engineered for mobility assistance.',
    'Rehab & Ortho': 'Explore neck braces, lumbar supports, shoulder immobilizers, and rehabilitation aids.',
    'Medical Devices': 'Track blood pressure, body temperature, blood glucose, and respiratory oxygen metrics with certified monitors.',
    'Respiratory Care': 'Continuous 10L medical oxygen concentrators, nebulizers, pulse oximeters, and respiratory care equipment.',
    'Diagnostics': 'Digital blood pressure monitors, glucose meters, clinical thermometers, and diagnostic tools.',
    'Surgicals & PPE': 'Acquire certified high-filtration face masks, nitrile gloves, isolation gowns, and disinfectants.',
    'Hospital Supplies': 'Professional lab scrubs, clinical linen, and patient transfer stretchers.',
    'Mother & Baby Care': 'Gentle maternal hygiene, postpartum support, and infant care equipment.'
  };

  // Filter logic
  const filteredProducts = productsInCollection(products, selectedCategory).filter(p => {
    if (!p) return false;

    const pCat = (p.category || '').toLowerCase().trim();
    const pTitle = (p.title || '').toLowerCase().trim();
    const pDesc = (p.description || '').toLowerCase().trim();
    const pBrand = (p.brand || '').toLowerCase().trim();
    const pTags = Array.isArray(p.tags) 
      ? p.tags.map(t => String(t || '').toLowerCase().trim()) 
      : (typeof p.tags === 'string' ? p.tags.split(',').map(t => t.toLowerCase().trim()) : []);

    // Brand filter
    if (selectedBrand !== 'All' && brandKey(p.brand) !== selectedBrand) return false;
    
    // Price filter
    if (priceFilter !== 'All') {
      const priceNum = Number(p.price) || 0;
      if (priceFilter === 'under2k' && priceNum >= 2000) return false;
      if (priceFilter === '2k-10k' && (priceNum < 2000 || priceNum > 10000)) return false;
      if (priceFilter === 'over10k' && priceNum <= 10000) return false;
    }

    // Search query
    if (searchQuery.trim().length > 0) {
      const target = searchQuery.toLowerCase().trim();
      const titleMatch = pTitle.includes(target);
      const descMatch = pDesc.includes(target);
      const brandMatch = pBrand.includes(target);
      const catMatch = pCat.includes(target);
      const tagMatch = pTags.some(t => t.includes(target));
      if (!titleMatch && !descMatch && !brandMatch && !catMatch && !tagMatch) return false;
    }

    return true;
  });

  // Sort logic
  const sortedProducts = [...filteredProducts].sort((a, b) => {
    if (sortBy === 'price-low') return a.price - b.price;
    if (sortBy === 'price-high') return b.price - a.price;
    if (sortBy === 'discount') return discountPercent(b) - discountPercent(a);
    return a.title.localeCompare(b.title);
  });

  const clearAllFilters = () => {
    if (typeof window !== 'undefined') window.__pendingCategory = 'All';
    setSelectedCategory('All');
    setPriceFilter('All');
    setSelectedBrand('All');
    setSearchQuery('');
  };

  const priceLabels = { under2k: 'Under ₹2,000', '2k-10k': '₹2,000 to ₹10,000', over10k: 'Over ₹10,000' };
  const activeFilters = [
    selectedCategory !== 'All' && { label: selectedCategory, clear: () => setSelectedCategory('All') },
    selectedBrand !== 'All' && { label: brands.find(b => b.key === selectedBrand)?.name || selectedBrand, clear: () => setSelectedBrand('All') },
    priceFilter !== 'All' && { label: priceLabels[priceFilter], clear: () => setPriceFilter('All') },
    searchQuery.trim() && { label: `"${searchQuery}"`, clear: () => setSearchQuery('') }
  ].filter(Boolean);

  const perPage = Math.max(1, Number(displayPerPage) || 20);
  const totalPages = Math.ceil(sortedProducts.length / perPage) || 1;
  const startIndex = (currentPage - 1) * perPage;
  const endIndex = Math.min(startIndex + perPage, sortedProducts.length);
  const paginatedProducts = sortedProducts.slice(startIndex, startIndex + perPage);

  return (
    <div className="catalog-container animate-fade-in">
      
      {/* Category Heading & Description at the Top */}
      <div className="catalog-header">
        <h1 className="catalog-title">
          {selectedCategory === 'All' ? 'All products' : selectedCategory}
        </h1>
        <p className="catalog-desc">
          {categoryDescriptions[selectedCategory] || (selectedCategory === 'All' ? categoryDescriptions.All : '')}
        </p>
      </div>

      <div className="catalog-toolbar">
        <div className="catalog-filters">
          <label>
            <span>Collection</span>
            <select className="form-input" value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)}>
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
          <label>
            <span>Sort by</span>
            <select className="form-input" value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
              <option value="popular">Name: A to Z</option>
              <option value="price-low">Price: low to high</option>
              <option value="price-high">Price: high to low</option>
              <option value="discount">Biggest discount</option>
            </select>
          </label>
        </div>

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
